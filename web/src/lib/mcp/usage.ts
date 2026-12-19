/**
 * Anonymous MCP usage counters, kept in Redis over Upstash's REST API.
 *
 * Only two things are counted, per UTC day: which tool was called, and which
 * client (agent) connected, from the `clientInfo.name` it sends on
 * `initialize`. Tool arguments, search queries and IPs are never stored.
 *
 * Counting is off unless a Redis store is connected: the Upstash integration
 * from the Vercel Marketplace sets KV_REST_API_URL / KV_REST_API_TOKEN (older
 * setups use UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN).
 */

const RETENTION_SECONDS = 400 * 24 * 60 * 60;
const STATS_DAYS = 30;

function redisConfig() {
    const env =
        (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
    const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
    const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
    return url && token ? { url, token } : null;
}

async function pipeline(commands: Array<Array<string | number>>, timeoutMs = 800) {
    const config = redisConfig();
    if (!config || commands.length === 0) return null;
    const response = await fetch(`${config.url}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Redis pipeline failed: ${response.status}`);
    return (await response.json()) as Array<{ result?: unknown; error?: string }>;
}

const utcDay = (date = new Date()) => date.toISOString().slice(0, 10);

/** Keep client names to a short, plain label ("claude-code", "cursor-vscode"). */
export function normalizeClientName(name: unknown) {
    const clean = String(name ?? "")
        .toLowerCase()
        .replace(/[^a-z0-9._ -]/g, "")
        .trim()
        .slice(0, 40);
    return clean || "unknown";
}

export interface McpUsageEvent {
    kind: "tool" | "client";
    name: string;
}

/** Count a batch of events. Never throws: usage counting must not break MCP. */
export async function recordMcpUsage(events: McpUsageEvent[]) {
    if (events.length === 0 || !redisConfig()) return;
    const day = utcDay();
    const commands: Array<Array<string | number>> = [];
    for (const event of events) {
        const key = `mcp:${event.kind === "tool" ? "tools" : "clients"}:${day}`;
        commands.push(["HINCRBY", key, event.name, 1], ["EXPIRE", key, RETENTION_SECONDS]);
    }
    try {
        await pipeline(commands);
    } catch (error) {
        console.warn("MCP usage counting skipped:", error);
    }
}

export interface McpUsageStats {
    configured: boolean;
    days: number;
    daily: Array<{ date: string; calls: number; connections: number }>;
    tools: Array<{ name: string; calls: number }>;
    clients: Array<{ name: string; connections: number }>;
}

function hashToRecord(result: unknown): Record<string, number> {
    // Upstash returns HGETALL as a flat [field, value, field, value, …] list.
    const record: Record<string, number> = {};
    if (Array.isArray(result)) {
        for (let i = 0; i + 1 < result.length; i += 2) record[String(result[i])] = Number(result[i + 1]) || 0;
    }
    return record;
}

export async function readMcpUsage(): Promise<McpUsageStats> {
    const empty: McpUsageStats = { configured: false, days: STATS_DAYS, daily: [], tools: [], clients: [] };
    if (!redisConfig()) return empty;

    const dates = Array.from({ length: STATS_DAYS }, (_, i) => {
        const date = new Date();
        date.setUTCDate(date.getUTCDate() - (STATS_DAYS - 1 - i));
        return utcDay(date);
    });
    const results = await pipeline(
        dates.flatMap((date) => [
            ["HGETALL", `mcp:tools:${date}`],
            ["HGETALL", `mcp:clients:${date}`],
        ]),
        3000
    );

    const tools: Record<string, number> = {};
    const clients: Record<string, number> = {};
    const daily = dates.map((date, i) => {
        const toolDay = hashToRecord(results?.[i * 2]?.result);
        const clientDay = hashToRecord(results?.[i * 2 + 1]?.result);
        let calls = 0;
        let connections = 0;
        for (const [name, count] of Object.entries(toolDay)) {
            tools[name] = (tools[name] ?? 0) + count;
            calls += count;
        }
        for (const [name, count] of Object.entries(clientDay)) {
            clients[name] = (clients[name] ?? 0) + count;
            connections += count;
        }
        return { date, calls, connections };
    });

    return {
        configured: true,
        days: STATS_DAYS,
        daily,
        tools: Object.entries(tools)
            .map(([name, calls]) => ({ name, calls }))
            .sort((a, b) => b.calls - a.calls),
        clients: Object.entries(clients)
            .map(([name, connections]) => ({ name, connections }))
            .sort((a, b) => b.connections - a.connections),
    };
}

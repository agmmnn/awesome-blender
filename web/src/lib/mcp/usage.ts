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

/**
 * Known MCP clients, matched against the name a client reports. Anything else
 * is counted as "other", so callers cannot add arbitrary names to the store
 * or to the public stats page.
 */
/** Match an exact token bounded by non-letters (handles "pi", "pi-cli", "pi_agent", not "copilot"). */
const token = (pattern: string) => new RegExp(`(?<![a-z])(?:${pattern})(?![a-z])`);

const KNOWN_CLIENTS: Array<[RegExp, string]> = [
    // Coding agents & IDEs (aligned with vercel-labs/skills + popular MCP IDEs)
    [/claude[- _]?code/, "claude-code"],
    [/claude/, "claude"],
    [/antigravity/, "antigravity"],
    [/cursor/, "cursor"],
    [/windsurf|codeium/, "windsurf"],
    [/codex/, "codex"],
    [/github[- _]?copilot|copilot/, "github-copilot"],
    [/visual studio code|vscode/, "vscode"],
    [/gemini/, "gemini"],
    [/roo[- _]?code|roo[- _]?cline/, "roo-code"],
    [token("roo"), "roo-code"],
    [/kilo[- _]?code/, "kilo-code"],
    [token("kilo"), "kilo-code"],
    [/cline/, "cline"],
    [/opencode/, "opencode"],
    [/openhands/, "openhands"],
    [/openclaw/, "openclaw"],
    [/aider/, "aider"],
    [/augment/, "augment"],
    [/continue/, "continue"],
    [/kiro/, "kiro"],
    [/junie/, "junie"],
    [/jetbrains|intellij|pycharm|webstorm|goland|clion|rider|phpstorm/, "jetbrains"],
    [token("zed"), "zed"],
    [token("warp"), "warp"],
    [token("amp|ampcode"), "amp"],
    [/goose/, "goose"],
    [/t3[- _]?code/, "t3-code"],
    [/trae/, "trae"],
    [/qoder/, "qoder"],
    [/qwen/, "qwen-code"],
    [/kimi/, "kimi-code"],
    [/kimchi/, "kimchi"],
    [/minimax/, "minimax-code"],
    [/mistral[- _]?vibe/, "mistral-vibe"],
    [/deepseek/, "deepseek"],
    [/grok/, "grok"],
    [/factory|droid/, "droid"],
    [/devin/, "devin"],
    [/replit/, "replit"],
    [/code[- _]?buddy/, "codebuddy"],
    [/code[- _]?studio/, "codestudio"],
    [/code[- _]?arts/, "codearts"],
    [/code[- _]?maker/, "codemaker"],
    [/command[- _]?code/, "command-code"],
    [/autohand/, "autohand"],
    [/deep[- _]?agents/, "deepagents"],
    [/dexto/, "dexto"],
    [/firebender/, "firebender"],
    [/forge[- _]?code/, "forgecode"],
    [/crush/, "crush"],
    [/hermes/, "hermes"],
    [/iflow/, "iflow"],
    [/inference[._ -]?sh/, "inference-sh"],
    [/lingma/, "lingma"],
    [/moxby/, "moxby"],
    [/neovate/, "neovate"],
    [/pochi/, "pochi"],
    [/posit/, "posit-assistant"],
    [/promptscript/, "promptscript"],
    [/reasonix/, "reasonix"],
    [/rovo[- _]?dev/, "rovodev"],
    [/sarvam/, "sarvam-code"],
    [/tabnine/, "tabnine"],
    [/terramind/, "terramind"],
    [/tinycloud/, "tinycloud"],
    [/zcode/, "zcode"],
    [/zencoder/, "zencoder"],
    [/zenflow/, "zenflow"],
    [/astrbot/, "astrbot"],
    [/cortex/, "cortex"],
    [/amazon[- _]?q|aws[- _]?q/, "amazon-q"],
    [/sourcegraph/, "sourcegraph"],
    [/avante|codecompanion|neovim|nvim/, "neovim"],
    [/xcode/, "xcode"],
    [token("kode"), "kode"],
    [token("adal"), "adal"],
    [token("ibm[- _]?bob|bob"), "ibm-bob"],
    [token("eve"), "eve"],
    [token("fx"), "fx"],
    [token("jazz"), "jazz"],
    [token("loaf"), "loaf"],
    [token("mux"), "mux"],
    [token("ona"), "ona"],
    [token("pi"), "pi"],

    // Chat apps, desktop hosts, automation & dev tools
    [/openai|chatgpt/, "chatgpt"],
    [/perplexity/, "perplexity"],
    [/raycast/, "raycast"],
    [/lm[- _]?studio/, "lm-studio"],
    [/cherry[- _]?studio/, "cherry-studio"],
    [/libre[- _]?chat/, "librechat"],
    [/open[- _]?webui/, "open-webui"],
    [/anything[- _]?llm/, "anythingllm"],
    [/typing[- _]?mind/, "typingmind"],
    [/msty/, "msty"],
    [/5ire/, "5ire"],
    [token("jan"), "jan"],
    [/mcpjam/, "mcpjam"],
    [/inspector/, "mcp-inspector"],
    [/smithery/, "smithery"],
    [token("n8n"), "n8n"],
    [/zapier/, "zapier"],
    [/langchain|langgraph/, "langchain"],
    [/pydantic/, "pydantic-ai"],
    [/llamaindex/, "llamaindex"],
    [/mastra/, "mastra"],
    [/blender/, "blender"],
];

export function normalizeClientName(name: unknown) {
    const reported = String(name ?? "").toLowerCase().slice(0, 80);
    if (!reported.trim()) return "unknown";
    return KNOWN_CLIENTS.find(([pattern]) => pattern.test(reported))?.[1] ?? "other";
}

/** Upper bounds per request, so one large batch cannot inflate the counts. */
export const MAX_TOOL_EVENTS_PER_REQUEST = 10;
const TOP_NAMES = 20;

export interface McpUsageEvent {
    kind: "tool" | "client";
    name: string;
}

/** Count a batch of events. Never throws: usage counting must not break MCP. */
export async function recordMcpUsage(events: McpUsageEvent[]) {
    if (events.length === 0 || !redisConfig()) return;
    const day = utcDay();
    const counts = new Map<string, Map<string, number>>();
    for (const event of events) {
        const key = `mcp:${event.kind === "tool" ? "tools" : "clients"}:${day}`;
        const fields = counts.get(key) ?? new Map<string, number>();
        fields.set(event.name, (fields.get(event.name) ?? 0) + 1);
        counts.set(key, fields);
    }
    const commands: Array<Array<string | number>> = [];
    for (const [key, fields] of counts) {
        for (const [name, count] of fields) commands.push(["HINCRBY", key, name, count]);
        commands.push(["EXPIRE", key, RETENTION_SECONDS]);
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
            .sort((a, b) => b.calls - a.calls)
            .slice(0, TOP_NAMES),
        clients: Object.entries(clients)
            .map(([name, connections]) => ({ name, connections }))
            .sort((a, b) => b.connections - a.connections)
            .slice(0, TOP_NAMES),
    };
}

/**
 * A stateless, read-only MCP server (Streamable HTTP transport, JSON responses) over the
 * Awesome Blender catalog. Served at /api/mcp by src/routes/api/mcp.ts.
 *
 * Tools:
 *   search_resources   ranked search with structured filters (any language)
 *   get_resources      full records for entry ids
 *   catalog_overview   sections, categories, tags and filter values
 */

import {
  MAX_TOOL_EVENTS_PER_REQUEST,
  normalizeClientName,
  recordMcpUsage,
  type McpUsageEvent,
} from "./usage";
import catalogJson from "@/data/catalog.json";
import lexiconJson from "@/data/search_lexicon.json";
import githubMetaJson from "@/data/github_meta.json";
import {
  buildIndex,
  iterEntries,
  search,
  type CatalogLike,
  type Lexicon,
  type SearchableEntry,
  type SearchFilters,
} from "@/lib/search";

const SITE_URL = "https://awesome-blender.vercel.app";
const SERVER_INFO = {
  name: "awesome-blender",
  title: "Awesome Blender",
  version: "1.0.0",
};
const PROTOCOL_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
];

const INSTRUCTIONS = `Awesome Blender is a curated catalog of about 600 Blender add-ons, AI/MCP tools, standalone apps, assets, tutorials and communities. Use it to recommend real, vetted tools instead of recalling them from memory.

How to use it:
- For a multi-step job (for example "a game-ready character"), split it into stages (modeling, UVs, texturing, rigging, export) and call search_resources once per stage.
- Write search_resources queries in concise English (translate the user's request if needed; Turkish also has a fallback lexicon), and reply in the user's language. Put hard constraints in filters (free, license, engines, agent, install, blender) rather than in the query text.
- If a response has confident=false, the catalog has nothing that fits well: say so, and do not present those results as recommendations.
- Recommend only entries returned by these tools, with their url. Mention when something is paid, its license, its install route and its Blender version when known, and when a GitHub repository is archived or has not been updated for a long time.
- catalog_overview lists the categories and tags; get_resources returns full records for ids.`;

// --------------------------------------------------------------------------- data

interface GithubMeta {
  stars: number;
  pushedAt: string | null;
  isArchived?: boolean;
}

interface CatalogEntry extends SearchableEntry {
  subgroupId?: string | null;
  secondaryLinks?: { label: { en: string }; url: string; type?: string }[];
  githubRepo?: string | null;
  blenderExtensionId?: string | null;
  platforms?: string[];
  addedAt?: string | null;
}

interface Catalog extends CatalogLike {
  stats: Record<string, unknown>;
  sections: (CatalogLike["sections"][number] & {
    description?: { en: string } | null;
    categories: (CatalogLike["sections"][number]["categories"][number] & {
      entries?: CatalogEntry[];
    })[];
  })[];
}

const catalog = catalogJson as unknown as Catalog;
const lexicon = lexiconJson as unknown as Lexicon;
const githubMeta = githubMetaJson as unknown as Record<string, GithubMeta>;

let cachedIndex: ReturnType<typeof buildIndex> | null = null;
const getIndex = () => (cachedIndex ??= buildIndex(catalog, lexicon));

const entriesById = new Map<string, CatalogEntry>(
  (iterEntries(catalog) as CatalogEntry[]).map((e) => [e.id, e]),
);

const SECTIONS = catalog.sections.map((s) => s.id);
const LICENSES = ["gpl", "mit", "zero", "cc", "by", "nc"];
const INSTALLS = [
  "builtin",
  "extensions",
  "github-release",
  "zip",
  "pip",
  "marketplace",
  "standalone",
  "web",
  "other",
];
const ENGINES = [
  "godot",
  "unity",
  "unreal",
  "three-js",
  "babylon-js",
  "roblox",
  "cocos",
  "defold",
  "bevy",
  "o3de",
  "source",
  "other",
];
const AGENT_CAPS = ["mcp", "cli", "python_api", "headless"] as const;

// --------------------------------------------------------------------------- formatting

function compact<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (
      v === null ||
      v === undefined ||
      v === "" ||
      (Array.isArray(v) && !v.length)
    )
      continue;
    if (
      typeof v === "object" &&
      !Array.isArray(v) &&
      !Object.keys(v as object).length
    )
      continue;
    out[k] = v;
  }
  return out as Partial<T>;
}

function github(entry: CatalogEntry) {
  if (!entry.githubRepo) return undefined;
  const meta = githubMeta[entry.githubRepo];
  return compact({
    repo: entry.githubRepo,
    stars: meta?.stars,
    lastPush: meta?.pushedAt,
    archived: meta?.isArchived || undefined,
  });
}

function agentList(entry: SearchableEntry): string[] {
  return AGENT_CAPS.filter((c) => entry.agent?.[c]);
}

function summary(entry: CatalogEntry) {
  return compact({
    id: entry.id,
    title: entry.title.en,
    url: entry.url,
    category: entry.categoryId,
    description: entry.description?.en,
    tags: entry.tags,
    paid: entry.isPaid || undefined,
    license: entry.licenses,
    install: entry.install,
    blender: entry.blender,
    engines: entry.engines,
    agent: agentList(entry),
    github: github(entry),
  });
}

function details(entry: CatalogEntry) {
  return compact({
    ...summary(entry),
    kind: entry.kind,
    subgroup: entry.subgroup?.en,
    media: entry.mediaType,
    links: entry.secondaryLinks?.map((l) => ({
      label: l.label.en,
      url: l.url,
    })),
    blenderExtension: entry.blenderExtensionId
      ? `https://extensions.blender.org/add-ons/${entry.blenderExtensionId}/`
      : undefined,
    platforms: entry.platforms,
    added: entry.addedAt,
    page: `${SITE_URL}/#${entry.id}`,
  });
}

// --------------------------------------------------------------------------- tools

const stringList = (values?: readonly string[], description?: string) => ({
  type: "array",
  items: values ? { type: "string", enum: values } : { type: "string" },
  ...(description ? { description } : {}),
});

const TOOLS = [
  {
    name: "search_resources",
    title: "Search Blender resources",
    description:
      "Search the curated Awesome Blender catalog for add-ons, AI/MCP tools, standalone apps, assets, tutorials and communities. Write `query` in concise English (translate the user's request if needed) and present the results in the user's language. Returns ranked entries with install route, Blender version, license, tags and GitHub activity, plus confident=false when nothing fits the request well.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "What the user needs, translated into concise English keywords (leave empty only when browsing purely by filters).",
        },
        free: {
          type: "boolean",
          description: "Only entries that cost nothing.",
        },
        license: stringList(
          LICENSES,
          "Any of these licenses (zero = CC0/public domain).",
        ),
        engines: stringList(ENGINES, "Works with any of these game engines."),
        agent: stringList(
          AGENT_CAPS,
          "An AI agent can drive it through all of these (mcp, cli, python_api, headless).",
        ),
        install: stringList(INSTALLS, "Any of these install routes."),
        blender: {
          type: "string",
          description: 'Must support this Blender version, e.g. "4.2".',
        },
        section: {
          type: "string",
          enum: SECTIONS,
          description: "Limit to one section.",
        },
        category: {
          type: "string",
          description: 'Limit to one category id, e.g. "add-ons/modeling".',
        },
        tags: stringList(
          Object.keys(lexicon.tags),
          "Must have all of these tags.",
        ),
        limit: { type: "integer", minimum: 1, maximum: 25, default: 8 },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_resources",
    title: "Get Blender resource details",
    description:
      "Full records for catalog entries by id (from search_resources): links, repository, Blender Extensions page, install route, versions, license, tags and when it was added.",
    inputSchema: {
      type: "object",
      properties: {
        ids: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: 20,
        },
      },
      required: ["ids"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "catalog_overview",
    title: "Awesome Blender catalog overview",
    description:
      "The catalog's sections and categories with entry counts, the tag vocabulary with meanings, and the filter values search_resources accepts. Pass a section to list only its categories.",
    inputSchema: {
      type: "object",
      properties: {
        section: { type: "string", enum: SECTIONS },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
] as const;

class ToolError extends Error {}

function asStrings(
  value: unknown,
  name: string,
  allowed?: readonly string[],
): string[] | undefined {
  if (value === undefined) return undefined;
  const list = typeof value === "string" ? [value] : value;
  if (!Array.isArray(list) || !list.every((v) => typeof v === "string")) {
    throw new ToolError(`${name} must be a list of strings.`);
  }
  if (allowed) {
    const bad = list.filter((v) => !allowed.includes(v));
    if (bad.length)
      throw new ToolError(
        `Unknown ${name}: ${bad.join(", ")}. Allowed: ${allowed.join(", ")}.`,
      );
  }
  return list;
}

function searchResources(args: Record<string, unknown>) {
  const query = args.query;
  if (typeof query !== "string") throw new ToolError("query must be a string.");
  const filters: SearchFilters = {
    free: args.free === true || undefined,
    license: asStrings(args.license, "license", LICENSES),
    engines: asStrings(args.engines, "engines", ENGINES),
    agent: asStrings(args.agent, "agent", AGENT_CAPS) as SearchFilters["agent"],
    install: asStrings(args.install, "install", INSTALLS),
    tags: asStrings(args.tags, "tags", Object.keys(lexicon.tags)),
    blender: typeof args.blender === "string" ? args.blender : undefined,
    section: typeof args.section === "string" ? args.section : undefined,
    category: typeof args.category === "string" ? args.category : undefined,
  };
  if (filters.section && !SECTIONS.includes(filters.section)) {
    throw new ToolError(
      `Unknown section ${filters.section}. Allowed: ${SECTIONS.join(", ")}.`,
    );
  }
  const limit = Math.min(Math.max(Number(args.limit) || 8, 1), 25);
  const res = search(getIndex(), query, { filters, limit });
  if (
    query.trim().length > 0 &&
    res.concepts.length === 0 &&
    /[^\x00-\x7F]/.test(query)
  ) {
    throw new ToolError(
      "Please translate `query` into English keywords before calling search_resources (the catalog index is in English); present the results in the user's language.",
    );
  }
  return {
    confident: res.confident,
    note: res.confident
      ? undefined
      : res.results.length
        ? "Nothing in the catalog matches this request well. These are the closest entries; do not recommend them unless they clearly fit."
        : "Nothing in the catalog matches this request and these filters.",
    understood: res.concepts.map((c) => c.text),
    results: res.results.map((r) => ({
      ...summary(r.entry as CatalogEntry),
      matched: r.matched,
    })),
  };
}

function getResources(args: Record<string, unknown>) {
  const ids = asStrings(args.ids, "ids");
  if (!ids?.length) throw new ToolError("ids must list at least one entry id.");
  const found = ids.slice(0, 20).map((id) => entriesById.get(id));
  return {
    resources: found.filter((e): e is CatalogEntry => !!e).map(details),
    notFound: ids.filter((_, i) => !found[i]),
  };
}

function catalogOverview(args: Record<string, unknown>) {
  const only = typeof args.section === "string" ? args.section : undefined;
  return {
    site: SITE_URL,
    stats: compact({
      entries: entriesById.size,
      githubRepos: catalog.stats.uniqueGithubRepos,
      blenderExtensions: catalog.stats.uniqueBlenderExtensions,
    }),
    sections: catalog.sections
      .filter((s) => !only || s.id === only)
      .map((s) => ({
        id: s.id,
        title: s.title.en,
        categories: s.categories.map((c) => ({
          id: c.id,
          title: c.title.en,
          entries: (c.entries ?? []).filter((e) => e.url).length,
        })),
      })),
    tags: only
      ? undefined
      : Object.entries(lexicon.tags).map(([tag, t]) => ({
          tag,
          facet: t.facet,
          meaning: t.meaning,
        })),
    filters: only
      ? undefined
      : {
          license: LICENSES,
          engines: ENGINES,
          agent: AGENT_CAPS,
          install: INSTALLS,
        },
  };
}

const HANDLERS: Record<string, (args: Record<string, unknown>) => unknown> = {
  search_resources: searchResources,
  get_resources: getResources,
  catalog_overview: catalogOverview,
};

// --------------------------------------------------------------------------- JSON-RPC

type Json = Record<string, unknown>;
interface RpcMessage {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Json;
}

const rpcError = (id: RpcMessage["id"], code: number, message: string) => ({
  jsonrpc: "2.0",
  id: id ?? null,
  error: { code, message },
});

/** Handle one JSON-RPC message; null for notifications and responses (no reply). */
export function handleMessage(msg: RpcMessage): Json | null {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return rpcError(null, -32600, "Invalid Request");
  }
  if (msg.id === undefined || !msg.method) return null; // notification or client response
  const { id, method, params = {} } = msg;
  const ok = (result: Json) => ({ jsonrpc: "2.0", id, result });

  switch (method) {
    case "initialize": {
      const requested = String(params.protocolVersion ?? "");
      return ok({
        protocolVersion: PROTOCOL_VERSIONS.includes(requested)
          ? requested
          : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS as unknown as Json[] });
    case "tools/call": {
      const name = String(params.name ?? "");
      const handler = HANDLERS[name];
      if (!handler) return rpcError(id, -32602, `Unknown tool: ${name}`);
      try {
        const result = handler((params.arguments as Json) ?? {}) as Json;
        return ok({
          content: [{ type: "text", text: JSON.stringify(result) }],
          structuredContent: result,
        });
      } catch (err) {
        if (!(err instanceof ToolError)) throw err;
        return ok({
          content: [{ type: "text", text: err.message }],
          isError: true,
        });
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

/** Streamable HTTP endpoint: POST carries JSON-RPC; there is no server-to-client stream. */
export async function handleMcpRequest(request: Request): Promise<Response> {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") {
    return new Response("This MCP endpoint accepts JSON-RPC over POST.", {
      status: 405,
      headers: { Allow: "POST, OPTIONS", ...CORS },
    });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(rpcError(null, -32700, "Parse error"), 400);
  }
  const messages = (Array.isArray(body) ? body : [body]) as RpcMessage[];
  // Count in parallel with the reply; recordMcpUsage never throws.
  const counting = recordMcpUsage(usageEvents(messages));
  if (Array.isArray(body)) {
    const replies = messages.map((m) => handleMessage(m)).filter(Boolean);
    await counting;
    return replies.length
      ? json(replies)
      : new Response(null, { status: 202, headers: CORS });
  }
  const reply = handleMessage(body as RpcMessage);
  await counting;
  return reply
    ? json(reply)
    : new Response(null, { status: 202, headers: CORS });
}

/** Which tool was called and which client connected; nothing else is kept. */
// Counts at most one connection and a few tool calls per request, whatever
// the batch size, so a single request cannot inflate the numbers.
function usageEvents(messages: RpcMessage[]): McpUsageEvent[] {
  const events: McpUsageEvent[] = [];
  let tools = 0;
  let client = false;
  for (const msg of messages) {
    if (!msg || typeof msg !== "object") continue;
    if (msg.method === "tools/call" && tools < MAX_TOOL_EVENTS_PER_REQUEST) {
      const name = String(msg.params?.name ?? "");
      if (Object.hasOwn(HANDLERS, name)) {
        events.push({ kind: "tool", name });
        tools += 1;
      }
    } else if (msg.method === "initialize" && !client) {
      const info = msg.params?.clientInfo as { name?: unknown } | undefined;
      events.push({ kind: "client", name: normalizeClientName(info?.name) });
      client = true;
    }
  }
  return events;
}

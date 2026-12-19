import { createFileRoute } from "@tanstack/react-router";
import { readMcpUsage } from "@/lib/mcp/usage";

/** Aggregated, anonymous MCP usage for the /stats page (cached for 10 minutes). */
export const Route = createFileRoute("/api/mcp-stats")({
    server: {
        handlers: {
            GET: async () => {
                try {
                    const stats = await readMcpUsage();
                    return Response.json(stats, {
                        headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" },
                    });
                } catch (error) {
                    console.error("Reading MCP usage failed:", error);
                    return Response.json({ error: "MCP usage is unavailable right now." }, { status: 503 });
                }
            },
        },
    },
});

import { createFileRoute } from "@tanstack/react-router";
import { loadStatsCardData, renderStatsCardSvg } from "@/lib/stats-card";

export const Route = createFileRoute("/api/stats-card.svg")({
    server: {
        handlers: {
            GET: async ({ request }) => {
                const url = new URL(request.url);
                const mode =
                    url.searchParams.get("mode") === "light" ? "light" : "dark";
                try {
                    const data = await loadStatsCardData();
                    const svg = await renderStatsCardSvg(mode, data);
                    return new Response(svg, {
                        headers: {
                            "Content-Type": "image/svg+xml; charset=utf-8",
                            "Cache-Control":
                                "public, s-maxage=600, stale-while-revalidate=3600",
                        },
                    });
                } catch (error) {
                    console.error("Failed to render stats card SVG:", error);
                    return new Response("Failed to render stats card", {
                        status: 500,
                    });
                }
            },
        },
    },
});

import { render, renderSvg } from "takumi-js";
import trafficData from "@/data/traffic.json";
import { readMcpUsage } from "@/lib/mcp/usage";

export const STATS_CARD_WIDTH = 800;
export const STATS_CARD_HEIGHT = 400;

export type CardMode = "dark" | "light";

export interface StatsCardSection {
    id: string;
    title: string;
    count: number;
}

export interface StatsCardMcp {
    configured: boolean;
    totalCalls: number;
    totalConnections: number;
    topClients: string[];
}

export interface StatsCardData {
    updatedDay: string;
    catalogTotal: number;
    catalogAdded30: number;
    sections: StatsCardSection[];
    stars: number;
    forks: number;
    starsAddedMonth: number;
    githubViews: number;
    githubUniques: number;
    githubClones: number;
    githubCloneUniques: number;
    githubDailyViews: number[];
    githubDailyDates: string[];
    webViews: number;
    webVisitors: number;
    countriesCount: number;
    topCountries: Array<{ name: string; visitors: number }>;
    mcp: StatsCardMcp;
}

const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
];

function compact(n: number): string {
    if (n >= 1000) {
        return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k`;
    }
    return String(n);
}

function formatInt(n: number): string {
    return n.toLocaleString("en-US");
}

function formatShortDay(isoDate: string | undefined): string {
    if (!isoDate) return "";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    const month = MONTHS[Number(parts[1]) - 1];
    return month ? `${month} ${parts[2]}` : isoDate;
}

function shortClientLabel(name: string): string {
    const cleaned = name
        .replace(/-mcp-client$/i, "")
        .replace(/-client$/i, "")
        .trim();
    return cleaned.length > 13 ? `${cleaned.slice(0, 12)}.` : cleaned;
}

function iconSvg(paths: string, color: string, size = 14): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

function blenderLogoSvg(mode: CardMode): string {
    const fill = mode === "dark" ? "#ffffff" : "#09090b";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="20" viewBox="18 268 180.928 147.722"><path d="M112.234 350.804c.328-5.895 3.22-11.094 7.574-14.78 4.278-3.62 10.032-5.828 16.31-5.832 6.277.004 12.03 2.21 16.31 5.832 4.355 3.687 7.246 8.886 7.578 14.78.332 6.062-2.102 11.7-6.38 15.87-4.356 4.246-10.563 6.914-17.504 6.914s-13.156-2.668-17.516-6.914c-4.273-4.172-6.707-9.81-6.37-15.87z" fill="${fill}"/><path d="M74.19 362.74c.04 2.3.78 6.786 1.883 10.297 2.32 7.414 6.258 14.278 11.742 20.328 5.625 6.21 12.543 11.207 20.543 14.746 8.4 3.727 17.524 5.63 26.973 5.6s18.562-1.95 26.972-5.7c7.993-3.578 14.91-8.586 20.532-14.813 5.476-6.074 9.406-12.95 11.73-20.367a51.44 51.44 0 0 0 2.207-11.367c.293-3.758.168-7.528-.363-11.29-1.043-7.332-3.582-14.215-7.484-20.49-3.583-5.76-8.184-10.808-13.66-15.058l.008-.008-55.402-42.555c-3.637-2.777-9.73-2.77-13.715.02-4.04 2.824-4.492 7.484-.9 10.433l-.012.008 23.05 18.75-70.363.074c-5.805.004-11.383 3.82-12.492 8.633-1.13 4.907 2.816 8.973 8.852 8.996l-.008.024 35.613-.07-63.555 48.777c-.078.062-.164.12-.242.183-5.988 4.6-7.93 12.227-4.156 17.06 3.836 4.914 11.98 4.918 18.04.02l34.684-28.38s-.504 3.832-.465 6.136zm89.12 12.825c-7.144 7.29-17.144 11.414-27.976 11.433s-20.84-4.074-27.99-11.344c-3.492-3.546-6.058-7.613-7.644-11.96-1.547-4.266-2.153-8.8-1.754-13.356a31.59 31.59 0 0 1 3.832-12.582c2.1-3.79 4.96-7.21 8.504-10.11 6.945-5.664 15.785-8.727 25.043-8.74s18.094 3.028 25.043 8.668c3.54 2.883 6.4 6.293 8.496 10.075 2.13 3.85 3.45 8.1 3.84 12.57.394 4.566-.207 9.1-1.758 13.36-1.582 4.352-4.145 8.426-7.637 11.985z" fill="${fill}"/></svg>`;
}

const ICONS = {
    layers: `<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>`,
    trendingUp: `<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>`,
    globe: `<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>`,
    appWindow: `<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 4v4"/><path d="M2 8h20"/><path d="M6 4v4"/>`,
    bot: `<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>`,
};

function buildSparklineSvg(
    values: number[],
    width: number,
    height: number,
    stroke: string,
    fillTop: string,
    fillBottom: string,
    gridLine: string
): string {
    const safeValues =
        values.length >= 2
            ? values
            : values.length === 1
              ? [values[0], values[0]]
              : [0, 0];
    const min = Math.min(...safeValues);
    const max = Math.max(...safeValues);
    const span = max - min || 1;
    const padX = 6;
    const padTop = 8;
    const padBottom = 6;
    const plotW = width - padX * 2;
    const plotH = height - padTop - padBottom;
    const midY = (padTop + plotH / 2).toFixed(1);
    const baseY = (height - 1).toFixed(1);

    const pts = safeValues.map((val, i) => ({
        x: padX + (i / (safeValues.length - 1)) * plotW,
        y: padTop + (1 - (val - min) / span) * plotH,
    }));

    let lineD = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
    for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const cx = ((prev.x + curr.x) / 2).toFixed(2);
        lineD += ` C ${cx} ${prev.y.toFixed(2)}, ${cx} ${curr.y.toFixed(2)}, ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
    }

    const last = pts[pts.length - 1];
    const areaD = `${lineD} L ${last.x.toFixed(2)} ${height - 1} L ${pts[0].x.toFixed(2)} ${height - 1} Z`;

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
        `<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">`,
        `<stop offset="0%" stop-color="${fillTop}" />`,
        `<stop offset="100%" stop-color="${fillBottom}" />`,
        `</linearGradient></defs>`,
        `<line x1="${padX}" y1="${midY}" x2="${width - padX}" y2="${midY}" stroke="${gridLine}" stroke-width="1" stroke-dasharray="3 3" />`,
        `<line x1="${padX}" y1="${baseY}" x2="${width - padX}" y2="${baseY}" stroke="${gridLine}" stroke-width="1" />`,
        `<path d="${areaD}" fill="url(#sg)" />`,
        `<path d="${lineD}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`,
        `<circle cx="${last.x.toFixed(2)}" cy="${last.y.toFixed(2)}" r="5" fill="${fillTop}" />`,
        `<circle cx="${last.x.toFixed(2)}" cy="${last.y.toFixed(2)}" r="2.75" fill="${stroke}" />`,
        `</svg>`,
    ].join("");
}

function getTheme(mode: CardMode) {
    if (mode === "light") {
        return {
            canvas: "#ffffff",
            outerBorder: "#e4e4e7",
            tileBg: "#fafafa",
            tileBorder: "#e4e4e7",
            ink: "#09090b",
            inkSecondary: "#52525b",
            inkMuted: "#71717a",
            orange: "#ea580c",
            orangeMid: "rgba(234, 88, 12, 0.60)",
            orangeSoft: "rgba(234, 88, 12, 0.34)",
            violet: "#7c3aed",
            violetSoftBg: "rgba(124, 58, 237, 0.10)",
            violetDot: "#7c3aed",
            green: "#15803d",
            greenSoftBg: "rgba(22, 163, 74, 0.11)",
            barTrack: "#e4e4e7",
            gridLine: "#e4e4e7",
            sparkStroke: "#ea580c",
            sparkFillTop: "rgba(234, 88, 12, 0.20)",
            sparkFillBottom: "rgba(234, 88, 12, 0)",
        };
    }

    return {
        canvas: "#09090b",
        outerBorder: "#27272a",
        tileBg: "#111113",
        tileBorder: "#27272a",
        ink: "#ffffff",
        inkSecondary: "#a1a1aa",
        inkMuted: "#8b8b96",
        orange: "#f97316",
        orangeMid: "rgba(249, 115, 22, 0.62)",
        orangeSoft: "rgba(249, 115, 22, 0.34)",
        violet: "#a78bfa",
        violetSoftBg: "rgba(167, 139, 250, 0.14)",
        violetDot: "#a855f7",
        green: "#4ade80",
        greenSoftBg: "rgba(34, 197, 94, 0.13)",
        barTrack: "#27272a",
        gridLine: "#27272a",
        sparkStroke: "#f97316",
        sparkFillTop: "rgba(249, 115, 22, 0.28)",
        sparkFillBottom: "rgba(249, 115, 22, 0)",
    };
}

export function buildBaseStatsCardData(mcp: StatsCardMcp): StatsCardData {
    const github = trafficData.github;
    const vercel = trafficData.vercel;
    const catalog = trafficData.catalog;
    const latestStars = github.stars[github.stars.length - 1];
    const latestStarMonth = github.starHistory[github.starHistory.length - 1];

    const topCountries = (vercel?.countries ?? [])
        .filter((country) => country.name !== "Others")
        .slice(0, 4)
        .map((country) => ({ name: country.name, visitors: country.visitors }));

    return {
        updatedDay: trafficData.updatedAt.slice(0, 10),
        catalogTotal: catalog?.total ?? 0,
        catalogAdded30: catalog?.addedLast30 ?? 0,
        sections: (catalog?.sections ?? []).map((s) => ({
            id: s.id,
            title: s.title,
            count: s.count,
        })),
        stars: latestStars?.stars ?? 0,
        forks: latestStars?.forks ?? 0,
        starsAddedMonth: latestStarMonth?.added ?? 0,
        githubViews: github.window.views,
        githubUniques: github.window.uniques,
        githubClones: github.window.clones,
        githubCloneUniques: github.window.cloneUniques,
        githubDailyViews: github.daily.map((d) => d.views),
        githubDailyDates: github.daily.map((d) => d.date),
        webViews: vercel?.window.pageviews ?? 0,
        webVisitors: vercel?.window.visitors ?? 0,
        countriesCount: vercel?.countries.length ?? 0,
        topCountries,
        mcp,
    };
}

export async function loadStatsCardData(): Promise<StatsCardData> {
    let mcp: StatsCardMcp = {
        configured: false,
        totalCalls: 0,
        totalConnections: 0,
        topClients: [],
    };
    try {
        const usage = await readMcpUsage();
        if (usage.configured) {
            mcp = {
                configured: true,
                totalCalls: usage.tools.reduce((sum, t) => sum + t.calls, 0),
                totalConnections: usage.clients.reduce(
                    (sum, c) => sum + c.connections,
                    0
                ),
                topClients: usage.clients
                    .slice(0, 2)
                    .map((c) => shortClientLabel(c.name)),
            };
        }
    } catch (error) {
        console.warn("Stats card MCP read skipped:", error);
    }
    return buildBaseStatsCardData(mcp);
}

export function StatsCard({
    mode,
    data,
}: {
    mode: CardMode;
    data: StatsCardData;
}) {
    const t = getTheme(mode);
    const barColors = [t.orange, t.orangeMid, t.orangeSoft];

    const catalogRows = [
        {
            label: "Add-ons",
            count: data.sections.find((s) => s.id === "add-ons")?.count ?? 0,
        },
        {
            label: "Resources",
            count: data.sections.find((s) => s.id === "resources")?.count ?? 0,
        },
        {
            label: "AI & MCP",
            count: data.sections.find((s) => s.id === "ai-mcp")?.count ?? 0,
        },
    ];
    const maxCatalogCount = Math.max(1, ...catalogRows.map((r) => r.count));

    const peakViews =
        data.githubDailyViews.length > 0
            ? Math.max(...data.githubDailyViews)
            : 0;
    const latestViews =
        data.githubDailyViews.length > 0
            ? data.githubDailyViews[data.githubDailyViews.length - 1]
            : 0;
    const firstDay = formatShortDay(data.githubDailyDates[0]);
    const lastDay = formatShortDay(
        data.githubDailyDates[data.githubDailyDates.length - 1]
    );

    const sparklineSvg = buildSparklineSvg(
        data.githubDailyViews,
        432,
        54,
        t.sparkStroke,
        t.sparkFillTop,
        t.sparkFillBottom,
        t.gridLine
    );

    const top3Countries = data.topCountries.slice(0, 3);
    const maxCountryVisitors = Math.max(
        1,
        ...top3Countries.map((c) => c.visitors)
    );

    const clientsText =
        data.mcp.topClients.length > 0
            ? data.mcp.topClients.join(", ")
            : "active clients";

    const mcpPrimary =
        data.mcp.configured && data.mcp.totalCalls >= 20
            ? {
                  value: compact(data.mcp.totalCalls),
                  unit: "calls (30d)",
                  footer: `${compact(data.mcp.totalConnections)} sessions · ${clientsText}`,
              }
            : data.mcp.configured && data.mcp.totalConnections > 0
              ? {
                    value: compact(data.mcp.totalConnections),
                    unit: "sessions (30d)",
                    footer: `${data.mcp.totalCalls} calls · ${clientsText}`,
                }
              : {
                    value: "3",
                    unit: "MCP tools",
                    footer: "awesome-blender.vercel.app/api/mcp",
                };

    const labelRowStyle = {
        display: "flex" as const,
        alignItems: "center" as const,
        gap: 6,
    };
    const eyebrowStyle = {
        fontSize: 10.5,
        fontWeight: 600,
        letterSpacing: "0.07em",
        color: t.inkMuted,
    };

    return (
        <div
            style={{
                width: STATS_CARD_WIDTH,
                height: STATS_CARD_HEIGHT,
                padding: 20,
                borderRadius: 14,
                border: `1px solid ${t.outerBorder}`,
                backgroundColor: t.canvas,
                display: "flex",
                flexDirection: "column",
                gap: 12,
                boxSizing: "border-box",
                color: t.ink,
            }}
        >
            {/* Header */}
            <div
                style={{
                    height: 24,
                    flexShrink: 0,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                }}
            >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <img
                        src={blenderLogoSvg(mode)}
                        width={24}
                        height={20}
                        alt=""
                        style={{ width: 24, height: 20, display: "flex" }}
                    />
                    <div
                        style={{
                            display: "flex",
                            alignItems: "baseline",
                            gap: 2,
                        }}
                    >
                        <span
                            style={{
                                fontSize: 15,
                                fontWeight: 700,
                                letterSpacing: "-0.02em",
                                color: t.ink,
                            }}
                        >
                            awesome-blender
                        </span>
                        <span
                            style={{
                                fontSize: 13,
                                fontWeight: 500,
                                color: t.inkSecondary,
                            }}
                        >
                            /stats
                        </span>
                    </div>
                </div>
            </div>

            {/* Row 1 */}
            <div
                style={{
                    height: 188,
                    flexShrink: 0,
                    display: "flex",
                    gap: 12,
                }}
            >
                {/* Catalog Hero Tile */}
                <div
                    style={{
                        width: 276,
                        flexShrink: 0,
                        borderRadius: 12,
                        padding: 18,
                        backgroundColor: t.tileBg,
                        border: `1px solid ${t.tileBorder}`,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        boxSizing: "border-box",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                        }}
                    >
                        <div style={labelRowStyle}>
                            <img
                                src={iconSvg(ICONS.layers, t.orange, 14)}
                                width={14}
                                height={14}
                                alt=""
                                style={{
                                    width: 14,
                                    height: 14,
                                    display: "flex",
                                }}
                            />
                            <span style={{ ...eyebrowStyle, color: t.orange }}>
                                CATALOG
                            </span>
                        </div>
                        <span
                            style={{
                                fontSize: 10.5,
                                fontWeight: 600,
                                color: t.green,
                                backgroundColor: t.greenSoftBg,
                                padding: "2px 8px",
                                borderRadius: 999,
                            }}
                        >
                            {`+${data.catalogAdded30} / 30d`}
                        </span>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column" }}>
                        <span
                            style={{
                                fontSize: 44,
                                fontWeight: 700,
                                letterSpacing: "-0.04em",
                                lineHeight: 0.95,
                                color: t.ink,
                            }}
                        >
                            {formatInt(data.catalogTotal)}
                        </span>
                        <span
                            style={{
                                fontSize: 12,
                                color: t.inkSecondary,
                                marginTop: 4,
                            }}
                        >
                            curated resources
                        </span>
                    </div>

                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 7,
                        }}
                    >
                        {catalogRows.map((row, idx) => {
                            const pct = Math.max(
                                10,
                                Math.round((row.count / maxCatalogCount) * 100)
                            );
                            return (
                                <div
                                    key={row.label}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 8,
                                    }}
                                >
                                    <span
                                        style={{
                                            width: 66,
                                            flexShrink: 0,
                                            fontSize: 11,
                                            color: t.inkSecondary,
                                        }}
                                    >
                                        {row.label}
                                    </span>
                                    <div
                                        style={{
                                            flexGrow: 1,
                                            flexBasis: 0,
                                            height: 5,
                                            borderRadius: 999,
                                            backgroundColor: t.barTrack,
                                            display: "flex",
                                            overflow: "hidden",
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: `${pct}%`,
                                                height: 5,
                                                borderRadius: 999,
                                                backgroundColor: barColors[idx],
                                            }}
                                        />
                                    </div>
                                    <span
                                        style={{
                                            width: 24,
                                            flexShrink: 0,
                                            fontSize: 11,
                                            fontWeight: 600,
                                            color: t.ink,
                                            textAlign: "right",
                                        }}
                                    >
                                        {row.count}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Repo Traffic 14D Tile */}
                <div
                    style={{
                        flexGrow: 1,
                        flexBasis: 0,
                        borderRadius: 12,
                        padding: 18,
                        backgroundColor: t.tileBg,
                        border: `1px solid ${t.tileBorder}`,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        boxSizing: "border-box",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                        }}
                    >
                        <div style={labelRowStyle}>
                            <img
                                src={iconSvg(ICONS.trendingUp, t.orange, 14)}
                                width={14}
                                height={14}
                                alt=""
                                style={{
                                    width: 14,
                                    height: 14,
                                    display: "flex",
                                }}
                            />
                            <span style={eyebrowStyle}>REPO TRAFFIC · 14D</span>
                        </div>
                        <span style={{ fontSize: 11, color: t.inkMuted }}>
                            {`Peak ${formatInt(peakViews)}/d  ·  ${formatInt(latestViews)} latest`}
                        </span>
                    </div>

                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-end",
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                alignItems: "baseline",
                                gap: 6,
                            }}
                        >
                            <span
                                style={{
                                    fontSize: 34,
                                    fontWeight: 700,
                                    letterSpacing: "-0.03em",
                                    lineHeight: 1,
                                    color: t.ink,
                                }}
                            >
                                {compact(data.githubViews)}
                            </span>
                            <span
                                style={{
                                    fontSize: 12.5,
                                    color: t.inkSecondary,
                                }}
                            >
                                views
                            </span>
                            <span
                                style={{
                                    fontSize: 11.5,
                                    color: t.inkMuted,
                                }}
                            >
                                {`· ${compact(data.githubUniques)} unique`}
                            </span>
                        </div>

                        <div
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "flex-end",
                            }}
                        >
                            <div
                                style={{
                                    display: "flex",
                                    alignItems: "baseline",
                                    gap: 4,
                                }}
                            >
                                <span
                                    style={{
                                        fontSize: 18,
                                        fontWeight: 700,
                                        letterSpacing: "-0.02em",
                                        lineHeight: 1,
                                        color: t.ink,
                                    }}
                                >
                                    {compact(data.githubClones)}
                                </span>
                                <span
                                    style={{ fontSize: 11, color: t.inkMuted }}
                                >
                                    clones
                                </span>
                            </div>
                            <span
                                style={{
                                    fontSize: 10.5,
                                    color: t.inkMuted,
                                    marginTop: 2,
                                }}
                            >
                                {`${compact(data.githubCloneUniques)} unique`}
                            </span>
                        </div>
                    </div>

                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 4,
                        }}
                    >
                        <div
                            style={{ display: "flex", width: 432, height: 54 }}
                        >
                            <img
                                src={sparklineSvg}
                                width={432}
                                height={54}
                                alt=""
                                style={{
                                    width: 432,
                                    height: 54,
                                    display: "flex",
                                }}
                            />
                        </div>
                        <div
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                paddingLeft: 6,
                                paddingRight: 6,
                                fontSize: 10,
                                color: t.inkMuted,
                            }}
                        >
                            <span>{firstDay}</span>
                            <span>{lastDay}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Row 2 */}
            <div
                style={{
                    flexGrow: 1,
                    flexBasis: 0,
                    display: "flex",
                    gap: 12,
                }}
            >
                {/* Global Reach Tile (Ranked Bars) */}
                <div
                    style={{
                        flexGrow: 1.08,
                        flexBasis: 0,
                        borderRadius: 12,
                        padding: 16,
                        backgroundColor: t.tileBg,
                        border: `1px solid ${t.tileBorder}`,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        boxSizing: "border-box",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                        }}
                    >
                        <div style={labelRowStyle}>
                            <img
                                src={iconSvg(ICONS.globe, t.inkMuted, 14)}
                                width={14}
                                height={14}
                                alt=""
                                style={{
                                    width: 14,
                                    height: 14,
                                    display: "flex",
                                }}
                            />
                            <span style={eyebrowStyle}>GLOBAL REACH</span>
                        </div>
                        <div
                            style={{
                                display: "flex",
                                alignItems: "baseline",
                                gap: 3,
                                fontSize: 11,
                            }}
                        >
                            <span style={{ fontWeight: 700, color: t.ink }}>
                                {data.countriesCount}
                            </span>
                            <span style={{ color: t.inkMuted }}>countries</span>
                        </div>
                    </div>

                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 7,
                        }}
                    >
                        {top3Countries.map((country, idx) => {
                            const pct = Math.max(
                                14,
                                Math.round(
                                    (country.visitors / maxCountryVisitors) *
                                        100
                                )
                            );
                            return (
                                <div
                                    key={country.name}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 8,
                                    }}
                                >
                                    <span
                                        style={{
                                            width: 22,
                                            flexShrink: 0,
                                            fontSize: 11,
                                            fontWeight: 700,
                                            color: t.ink,
                                        }}
                                    >
                                        {country.name}
                                    </span>
                                    <div
                                        style={{
                                            flexGrow: 1,
                                            flexBasis: 0,
                                            height: 6,
                                            borderRadius: 999,
                                            backgroundColor: t.barTrack,
                                            display: "flex",
                                            overflow: "hidden",
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: `${pct}%`,
                                                height: 6,
                                                borderRadius: 999,
                                                backgroundColor: barColors[idx],
                                            }}
                                        />
                                    </div>
                                    <span
                                        style={{
                                            width: 22,
                                            flexShrink: 0,
                                            fontSize: 11,
                                            fontWeight: 600,
                                            color: t.inkSecondary,
                                            textAlign: "right",
                                        }}
                                    >
                                        {country.visitors}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Web 30D Tile (Clean Typographic) */}
                <div
                    style={{
                        flexGrow: 0.92,
                        flexBasis: 0,
                        borderRadius: 12,
                        padding: 16,
                        backgroundColor: t.tileBg,
                        border: `1px solid ${t.tileBorder}`,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        boxSizing: "border-box",
                    }}
                >
                    <div style={labelRowStyle}>
                        <img
                            src={iconSvg(ICONS.appWindow, t.inkMuted, 14)}
                            width={14}
                            height={14}
                            alt=""
                            style={{ width: 14, height: 14, display: "flex" }}
                        />
                        <span style={eyebrowStyle}>WEB · 30D</span>
                    </div>

                    <div
                        style={{
                            display: "flex",
                            alignItems: "baseline",
                            gap: 6,
                        }}
                    >
                        <span
                            style={{
                                fontSize: 34,
                                fontWeight: 700,
                                letterSpacing: "-0.03em",
                                lineHeight: 1,
                                color: t.ink,
                            }}
                        >
                            {compact(data.webViews)}
                        </span>
                        <span style={{ fontSize: 12.5, color: t.inkSecondary }}>
                            views
                        </span>
                    </div>

                    <div
                        style={{
                            display: "flex",
                            alignItems: "baseline",
                            gap: 4,
                            fontSize: 11.5,
                            color: t.inkMuted,
                        }}
                    >
                        <span style={{ fontWeight: 600, color: t.ink }}>
                            {compact(data.webVisitors)}
                        </span>
                        <span>visitors</span>
                        <span>·</span>
                        <span style={{ fontWeight: 600, color: t.ink }}>
                            {formatInt(data.forks)}
                        </span>
                        <span>forks</span>
                    </div>
                </div>

                {/* Live MCP Agents Tile */}
                <div
                    style={{
                        flexGrow: 1,
                        flexBasis: 0,
                        borderRadius: 12,
                        padding: 16,
                        backgroundColor: t.tileBg,
                        border: `1px solid ${t.tileBorder}`,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        boxSizing: "border-box",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                        }}
                    >
                        <div style={labelRowStyle}>
                            <img
                                src={iconSvg(ICONS.bot, t.violet, 14)}
                                width={14}
                                height={14}
                                alt=""
                                style={{
                                    width: 14,
                                    height: 14,
                                    display: "flex",
                                }}
                            />
                            <span style={{ ...eyebrowStyle, color: t.violet }}>
                                MCP AGENTS
                            </span>
                        </div>
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                                fontSize: 9.5,
                                fontWeight: 700,
                                letterSpacing: "0.06em",
                                color: t.violet,
                                backgroundColor: t.violetSoftBg,
                                padding: "2px 7px",
                                borderRadius: 999,
                            }}
                        >
                            <div
                                style={{
                                    width: 5,
                                    height: 5,
                                    borderRadius: 999,
                                    backgroundColor: t.violetDot,
                                }}
                            />
                            <span>LIVE</span>
                        </div>
                    </div>

                    <div
                        style={{
                            display: "flex",
                            alignItems: "baseline",
                            gap: 6,
                        }}
                    >
                        <span
                            style={{
                                fontSize: 34,
                                fontWeight: 700,
                                letterSpacing: "-0.03em",
                                lineHeight: 1,
                                color: t.ink,
                            }}
                        >
                            {mcpPrimary.value}
                        </span>
                        <span style={{ fontSize: 12, color: t.inkSecondary }}>
                            {mcpPrimary.unit}
                        </span>
                    </div>

                    <span
                        style={{
                            fontSize: 11,
                            color: t.inkMuted,
                            lineHeight: 1.25,
                        }}
                    >
                        {mcpPrimary.footer}
                    </span>
                </div>
            </div>
        </div>
    );
}

export async function renderStatsCardSvg(
    mode: CardMode,
    data: StatsCardData
): Promise<string> {
    return renderSvg(<StatsCard mode={mode} data={data} />, {
        width: STATS_CARD_WIDTH,
        height: STATS_CARD_HEIGHT,
    });
}

export async function renderStatsCardPng(
    mode: CardMode,
    data: StatsCardData
): Promise<Uint8Array> {
    return render(<StatsCard mode={mode} data={data} />, {
        width: STATS_CARD_WIDTH * 2,
        height: STATS_CARD_HEIGHT * 2,
        devicePixelRatio: 2,
        format: "png",
    });
}

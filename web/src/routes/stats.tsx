import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
    RankList,
    ShareBar,
    TrafficChart,
    TrafficTable,
    formatDay,
    formatNumber,
    type ChartRow,
    type ChartSeries,
} from "@/components/traffic-chart";
import {
    CommunityCard,
    McpUsage,
    Records,
    WeekHeatmap,
    WorldMap,
    type Community,
    type RecordItem,
} from "@/components/stats-widgets";
import { SITE_URL } from "@/lib/seo";
import trafficData from "@/data/traffic.json";

interface Breakdown {
    name: string;
    visitors: number;
    pageviews: number;
}

interface MonthRow {
    date: string;
    added: number;
    total: number;
}

interface Traffic {
    updatedAt: string;
    repo: string;
    github: {
        daily: Array<{ date: string; views?: number; uniques?: number; clones?: number; cloneUniques?: number }>;
        window: { views: number; uniques: number; clones: number; cloneUniques: number };
        referrers: Array<{ name: string; views: number; uniques: number }>;
        paths: Array<{ path: string; views: number; uniques: number }>;
        stars: Array<{ date: string; stars: number; forks: number }>;
        starHistory?: MonthRow[];
        createdAt?: string;
        community?: Community | null;
    };
    vercel: null | {
        daily: Array<{ date: string; pageviews: number; visitors: number }>;
        window: { days: number; pageviews: number; visitors: number };
        referrers: Breakdown[];
        pages: Breakdown[];
        countries: Breakdown[];
        devices: Breakdown[];
        os: Breakdown[];
        heatmap?: number[][];
    };
    catalog?: null | {
        total: number;
        addedLast30: number;
        monthly: MonthRow[];
        sections: Array<{ id: string; title: string; emoji: string; count: number }>;
    };
}

const traffic = trafficData as unknown as Traffic;

const GITHUB_SERIES: ChartSeries[] = [
    { key: "views", label: "Views", color: "var(--series-1)" },
    { key: "uniques", label: "Unique visitors", color: "var(--series-2)" },
];
const CLONE_SERIES: ChartSeries[] = [
    { key: "clones", label: "Clones", color: "var(--series-1)" },
    { key: "cloneUniques", label: "Unique cloners", color: "var(--series-2)" },
];
const VERCEL_SERIES: ChartSeries[] = [
    { key: "pageviews", label: "Page views", color: "var(--series-1)" },
    { key: "visitors", label: "Visitors", color: "var(--series-2)" },
];
const STAR_SERIES: ChartSeries[] = [{ key: "total", label: "Stars", color: "var(--series-1)" }];
const CATALOG_SERIES: ChartSeries[] = [{ key: "total", label: "Resources", color: "var(--series-1)" }];

const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");
const MCP_ENDPOINT = `${SITE_HOST}/api/mcp`;

export const Route = createFileRoute("/stats")({
    head: () => ({
        meta: [
            { title: "Open stats — Awesome Blender" },
            {
                name: "description",
                content:
                    "Public numbers for Awesome Blender: repository traffic and stars, website visitors, MCP agent activity and catalog growth.",
            },
        ],
    }),
    component: StatsPage,
});

const regionNames =
    typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "region" }) : null;

function countryName(code: string) {
    try {
        return regionNames?.of(code) ?? code;
    } catch {
        return code;
    }
}

/**
 * Country names come from the browser's Intl data, which differs from the
 * server's ("Hong Kong" vs "Hong Kong SAR China"), so the server renders the
 * code and the name fills in once the page has hydrated.
 */
function countryLabel(code: string, hydrated: boolean) {
    if (!/^[A-Z]{2}$/.test(code)) return code;
    const flag = String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
    return (
        <>
            <span aria-hidden="true">{flag}</span> {hydrated ? countryName(code) : code}
        </>
    );
}

/** "Others" is the API's long-tail bucket: always list it last. */
function ranked(rows: Breakdown[]) {
    return [...rows].sort((a, b) => Number(a.name === "Others") - Number(b.name === "Others") || b.visitors - a.visitors);
}

function capitalize(value: string) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Drop the empty days before the site's first recorded visit. */
function fromFirstVisit<T extends { pageviews: number }>(rows: T[]) {
    const first = rows.findIndex((row) => row.pageviews > 0);
    return first <= 0 ? rows : rows.slice(first);
}

function lastDays<T extends { date: string }>(rows: T[], days: number) {
    return rows.slice(Math.max(0, rows.length - days));
}

function compact(value: number) {
    return value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(value);
}

function StatTile({ value, label, tilt, accent }: { value: number; label: string; tilt: string; accent?: boolean }) {
    return (
        <div className={accent ? "stats-tile stats-tile--accent" : "stats-tile"} style={{ "--tilt": tilt } as React.CSSProperties}>
            <span className="stats-tile-value">{formatNumber(value)}</span>
            <span className="stats-tile-label">{label}</span>
        </div>
    );
}

function Card({
    title,
    meta,
    children,
    className,
}: {
    title: string;
    meta?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <section className={`stats-card ${className ?? ""}`}>
            <header className="stats-card-head">
                <h3>{title}</h3>
                {meta && <span className="stats-card-meta">{meta}</span>}
            </header>
            {children}
        </section>
    );
}

/** Section heading with the real address it measures, linked when it is a page. */
function SectionHead({
    id,
    title,
    href,
    address,
    children,
}: {
    id: string;
    title: string;
    href?: string;
    address: string;
    children?: React.ReactNode;
}) {
    return (
        <div className="stats-section-head">
            <h2 id={id}>
                {title}
                {href ? (
                    <a className="stats-address" href={href} target="_blank" rel="noopener noreferrer">
                        {address}
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </a>
                ) : (
                    <span className="stats-address">{address}</span>
                )}
            </h2>
            {children}
        </div>
    );
}

function RangeSwitch({ value, options, onChange }: { value: number; options: number[]; onChange: (days: number) => void }) {
    return (
        <div className="benum stats-range" role="group" aria-label="Date range">
            {options.map((days) => (
                <button key={days} type="button" className="benum-cell" aria-pressed={value === days} onClick={() => onChange(days)}>
                    <span className="benum-label">{days === Infinity ? "All" : `${days}d`}</span>
                </button>
            ))}
        </div>
    );
}

function buildRecords(): RecordItem[] {
    const { github, vercel, catalog } = traffic;
    const items: RecordItem[] = [];
    const bestRepoDay = github.daily.reduce<(typeof github.daily)[number] | null>(
        (best, row) => ((row.views ?? 0) > (best?.views ?? -1) ? row : best),
        null
    );
    if (bestRepoDay) {
        items.push({ emoji: "🔥", value: formatNumber(bestRepoDay.views ?? 0), label: "views on the best repo day", detail: formatDay(bestRepoDay.date, true) });
    }
    const bestSiteDay = vercel?.daily.reduce<(typeof vercel.daily)[number] | null>(
        (best, row) => (row.pageviews > (best?.pageviews ?? -1) ? row : best),
        null
    );
    if (bestSiteDay) {
        items.push({ emoji: "🚀", value: formatNumber(bestSiteDay.pageviews), label: "page views on the best site day", detail: formatDay(bestSiteDay.date, true) });
    }
    const lastMonth = github.starHistory?.[github.starHistory.length - 1];
    if (lastMonth) {
        items.push({ emoji: "⭐", value: `+${formatNumber(lastMonth.added)}`, label: "stars this month", detail: `${formatNumber(lastMonth.total)} in total` });
    }
    const external = github.referrers.find((r) => r.name !== "github.com");
    if (external) {
        items.push({ emoji: "🧭", value: external.name, label: "top way in from outside GitHub", detail: `${formatNumber(external.views)} repo views` });
    }
    const fromGithub = vercel?.referrers.find((r) => r.name === "github.com");
    if (vercel && fromGithub && vercel.window.visitors > 0) {
        const share = Math.round((fromGithub.visitors / vercel.window.visitors) * 100);
        items.push({ emoji: "🔗", value: `${share}%`, label: "of site visitors came from GitHub", detail: `${formatNumber(fromGithub.visitors)} of ${formatNumber(vercel.window.visitors)}` });
    }
    if (catalog) {
        items.push({ emoji: "🧩", value: `+${formatNumber(catalog.addedLast30)}`, label: "resources added in 30 days", detail: `${formatNumber(catalog.total)} in the catalog` });
    }
    return items;
}

function StatsPage() {
    const { github, vercel, catalog } = traffic;
    const [range, setRange] = React.useState(14);
    const githubRows = (range === Infinity ? github.daily : lastDays(github.daily, range)) as ChartRow[];
    const historyDays = github.daily.length;
    // Longer ranges appear once the snapshots have collected that much history.
    const rangeOptions = [14, 30, 90].filter((days, i) => i === 0 || historyDays > [14, 30][i - 1]);
    if (historyDays > 90) rangeOptions.push(Infinity);
    const stars = github.stars[github.stars.length - 1];
    // The snapshot's own UTC day is still in progress when it is taken.
    const snapshotDay = traffic.updatedAt.slice(0, 10);
    const vercelRows = fromFirstVisit(vercel?.daily ?? []) as unknown as ChartRow[];
    const repoUrl = `https://github.com/${traffic.repo}`;
    const records = React.useMemo(buildRecords, []);
    const [hydrated, setHydrated] = React.useState(false);
    React.useEffect(() => setHydrated(true), []);
    const milestones = React.useMemo(() => {
        const history = github.starHistory ?? [];
        return [500, 1000, 2000, 4000, 6000, 8000]
            .map((goal) => ({ goal, row: history.find((r) => r.total >= goal) }))
            .filter((m): m is { goal: number; row: MonthRow } => Boolean(m.row));
    }, [github.starHistory]);

    return (
        <TooltipProvider delayDuration={0}>
            <div className="app-shell stats-root flex min-h-screen w-full flex-col overflow-x-clip">
                <header className="site-header sticky top-0 z-50 w-full">
                    <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
                        <Link to="/" aria-label="Awesome Blender Home" className="pressable flex shrink-0 items-center rounded-lg">
                            <img src="/logo.webp" alt="Awesome Blender" width={254} height={72} className="h-7 w-auto object-contain sm:h-8" />
                        </Link>
                        <Link to="/" className="stats-back pressable">
                            <ArrowLeft className="size-3.5" aria-hidden="true" />
                            Directory
                        </Link>
                        <nav aria-label="Stats sections" className="stats-jump">
                            <a href="#repository">Repository</a>
                            {vercel && <a href="#website">Website</a>}
                            <a href="#agents">Agents</a>
                            {catalog && <a href="#catalog">Catalog</a>}
                        </nav>
                        <div className="ml-auto">
                            <ThemeToggle />
                        </div>
                    </div>
                </header>

                <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-14 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
                    <div className="stats-hero">
                        <div className="stats-hero-copy">
                            <span className="hero-sticker stats-sticker">Updated {formatDay(snapshotDay)}</span>
                            <h1 className="stats-title">
                                Open <span className="stats-title-pill">stats</span>
                            </h1>
                            <p className="stats-lede">
                                Who finds Awesome Blender, where they come from, and how the list grows. Refreshed daily from
                                GitHub, the website's analytics and the MCP server — GitHub only keeps two weeks of traffic, so
                                this page keeps the history.
                            </p>
                        </div>
                        <div className="stats-tiles">
                            <StatTile value={github.window.views} label="repo views · 14d" tilt="-1.5deg" accent />
                            <StatTile value={github.window.uniques} label="repo visitors · 14d" tilt="1deg" />
                            <StatTile value={github.window.clones} label="clones · 14d" tilt="-0.5deg" />
                            {stars && <StatTile value={stars.stars} label="GitHub stars" tilt="1.5deg" />}
                            {vercel && <StatTile value={vercel.window.visitors} label={`site visitors · ${vercel.window.days}d`} tilt="-1deg" />}
                            {catalog && <StatTile value={catalog.total} label="resources listed" tilt="0.8deg" />}
                        </div>
                    </div>

                    {records.length > 0 && (
                        <section aria-label="Records">
                            <Records items={records} />
                        </section>
                    )}

                    <section id="repository" className="stats-section" aria-labelledby="stats-repo">
                        <SectionHead id="stats-repo" title="Repository" href={repoUrl} address={`github.com/${traffic.repo}`}>
                            {rangeOptions.length > 1 && <RangeSwitch value={range} options={rangeOptions} onChange={setRange} />}
                        </SectionHead>
                        <div className="stats-grid">
                            <Card title="Views" meta={`${formatNumber(github.window.views)} views · ${formatNumber(github.window.uniques)} unique · 14 days`} className="span-8">
                                <TrafficChart rows={githubRows} series={GITHUB_SERIES} height={300} label="Daily repository views and unique visitors" />
                                <TrafficTable rows={githubRows} series={GITHUB_SERIES} />
                            </Card>
                            <Card title="Referring sites" meta="views · unique" className="span-4">
                                <RankList valueLabel="views" rows={github.referrers.map((r) => ({ key: r.name, name: r.name, value: r.views, secondary: r.uniques }))} />
                            </Card>
                            {github.starHistory && github.starHistory.length > 1 && (
                                <>
                                    <Card title="Star history" meta={`${formatNumber(stars?.stars ?? 0)} stars since ${formatDay(github.starHistory[0].date, true, "month")}`} className="span-8">
                                        <TrafficChart
                                            rows={github.starHistory as unknown as ChartRow[]}
                                            series={STAR_SERIES}
                                            height={300}
                                            granularity="month"
                                            label="Cumulative GitHub stars by month"
                                        />
                                        <TrafficTable rows={github.starHistory as unknown as ChartRow[]} series={STAR_SERIES} granularity="month" />
                                    </Card>
                                    <Card title="Milestones" meta="stars" className="span-4">
                                        <ol className="milestones">
                                            {milestones.map(({ goal, row }) => (
                                                <li key={goal}>
                                                    <span className="milestone-goal">{compact(goal)}</span>
                                                    <span className="milestone-date">{formatDay(row.date, true, "month")}</span>
                                                </li>
                                            ))}
                                        </ol>
                                    </Card>
                                </>
                            )}
                            <Card title="Popular content" meta="views · unique" className="span-4">
                                <RankList
                                    valueLabel="views"
                                    rows={github.paths.map((p) => ({
                                        key: p.path,
                                        name: p.path === "/" ? "Overview" : p.path,
                                        href: `${repoUrl}${p.path === "/" ? "" : p.path}`,
                                        value: p.views,
                                        secondary: p.uniques,
                                    }))}
                                />
                            </Card>
                            <Card title="Clones" meta={`${formatNumber(github.window.clones)} clones · ${formatNumber(github.window.cloneUniques)} unique · 14 days`} className="span-8">
                                <TrafficChart rows={githubRows} series={CLONE_SERIES} height={300} label="Daily repository clones and unique cloners" />
                                <TrafficTable rows={githubRows} series={CLONE_SERIES} />
                            </Card>
                            {github.community && (
                                <Card
                                    title="Community"
                                    meta={`building the list since ${formatDay(`${(github.createdAt ?? "2020-01-01").slice(0, 7)}-01`, true, "month")}`}
                                    className="span-12"
                                >
                                    <CommunityCard community={github.community} repoUrl={repoUrl} />
                                </Card>
                            )}
                        </div>
                    </section>

                    <section id="website" className="stats-section" aria-labelledby="stats-site">
                        <SectionHead id="stats-site" title="Website" href={SITE_URL} address={SITE_HOST} />
                        {vercel ? (
                            <div className="stats-grid">
                                <Card
                                    title="Visitors"
                                    meta={`${formatNumber(vercel.window.visitors)} visitors · ${formatNumber(vercel.window.pageviews)} page views · ${vercel.window.days} days`}
                                    className="span-8"
                                >
                                    <TrafficChart
                                        rows={vercelRows}
                                        series={VERCEL_SERIES}
                                        height={300}
                                        partialLast={vercelRows[vercelRows.length - 1]?.date === snapshotDay}
                                        label="Daily website page views and visitors"
                                    />
                                    <TrafficTable rows={vercelRows} series={VERCEL_SERIES} />
                                </Card>
                                <Card title="Referrers" meta="visitors" className="span-4">
                                    <RankList valueLabel="visitors" rows={ranked(vercel.referrers).map((r) => ({ key: r.name, name: r.name, value: r.visitors }))} />
                                </Card>
                                <Card title="Visitors around the world" meta={`${vercel.window.days} days`} className="span-8">
                                    <WorldMap rows={vercel.countries} />
                                </Card>
                                <Card title="Countries" meta="visitors" className="span-4">
                                    <RankList valueLabel="visitors" rows={ranked(vercel.countries).map((r) => ({ key: r.name, name: countryLabel(r.name, hydrated), value: r.visitors }))} />
                                </Card>
                                <Card title="When people visit" meta="page views · UTC" className="span-8">
                                    {vercel.heatmap ? (
                                        <WeekHeatmap grid={vercel.heatmap} />
                                    ) : (
                                        <p className="rank-empty">The weekday × hour view arrives with the next daily snapshot.</p>
                                    )}
                                </Card>
                                <Card title="Devices & systems" meta="share of visitors" className="span-4">
                                    <ShareBar rows={ranked(vercel.devices).map((r) => ({ key: r.name, label: capitalize(r.name), value: r.visitors }))} />
                                    <RankList valueLabel="visitors" limit={6} rows={ranked(vercel.os).map((r) => ({ key: r.name, name: r.name, value: r.visitors }))} />
                                </Card>
                            </div>
                        ) : (
                            <div className="stats-empty">
                                <strong>Website analytics are on their way.</strong>
                                <span>The next daily snapshot will bring in visitors, referrers and countries.</span>
                            </div>
                        )}
                    </section>

                    <section id="agents" className="stats-section" aria-labelledby="stats-agents">
                        <SectionHead id="stats-agents" title="Agents" address={MCP_ENDPOINT} />
                        <McpUsage endpoint={MCP_ENDPOINT} />
                    </section>

                    {catalog && (
                        <section id="catalog" className="stats-section" aria-labelledby="stats-catalog">
                            <SectionHead id="stats-catalog" title="Catalog" href={`${repoUrl}/tree/master/data`} address={`${formatNumber(catalog.total)} resources`} />
                            <div className="stats-grid">
                                <Card title="Growth" meta={`+${formatNumber(catalog.addedLast30)} in the last 30 days`} className="span-8">
                                    <TrafficChart
                                        rows={catalog.monthly as unknown as ChartRow[]}
                                        series={CATALOG_SERIES}
                                        height={300}
                                        granularity="month"
                                        label="Resources in the catalog by month"
                                    />
                                    <TrafficTable rows={catalog.monthly as unknown as ChartRow[]} series={CATALOG_SERIES} granularity="month" />
                                </Card>
                                <Card title="By section" meta="resources" className="span-4">
                                    <RankList
                                        valueLabel="resources"
                                        rows={catalog.sections.map((s) => ({
                                            key: s.id,
                                            name: (
                                                <>
                                                    <span aria-hidden="true">{s.emoji}</span> {s.title}
                                                </>
                                            ),
                                            value: s.count,
                                        }))}
                                    />
                                </Card>
                            </div>
                        </section>
                    )}

                    <p className="stats-footnote">
                        The repository and the website are separate audiences, so their numbers are not added together. Agent
                        activity counts which tool was called and which agent connected — never what was searched.{" "}
                        <a href={`${repoUrl}/blob/master/scripts/traffic.py`} target="_blank" rel="noopener noreferrer">
                            How it's collected <ArrowUpRight className="inline size-3" aria-hidden="true" />
                        </a>
                    </p>
                </main>
            </div>
        </TooltipProvider>
    );
}

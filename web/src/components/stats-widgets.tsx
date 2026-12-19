import * as React from "react";
import { RankList, TrafficChart, TrafficTable, formatNumber, type ChartSeries } from "@/components/traffic-chart";

// --------------------------------------------------------------------------- shared

/** Five-step single-hue (blue) ramp; index 0 is the lightest/least. */
const SEQ = ["var(--seq-1)", "var(--seq-2)", "var(--seq-3)", "var(--seq-4)", "var(--seq-5)"];

function binOf(value: number, max: number) {
    if (value <= 0 || max <= 0) return -1;
    return Math.min(SEQ.length - 1, Math.floor((value / max) * SEQ.length - 1e-9));
}

function RampLegend({ max, unit }: { max: number; unit: string }) {
    const step = max / SEQ.length;
    return (
        <div className="ramp-legend" aria-hidden="true">
            <span>0</span>
            {SEQ.map((color, i) => (
                <span key={color} className="ramp-swatch" style={{ background: color }} title={`${Math.round(step * i)}–${Math.round(step * (i + 1))} ${unit}`} />
            ))}
            <span>
                {formatNumber(max)} {unit}
            </span>
        </div>
    );
}

// --------------------------------------------------------------------------- world map

interface MapShape {
    id: string;
    alpha2: string | null;
    name: string;
    d: string;
}

/**
 * Choropleth of visitors by country. d3-geo, the world outline and the ISO code
 * table load only when the map mounts, so they stay out of the page's bundle.
 */
export function WorldMap({ rows }: { rows: Array<{ name: string; visitors: number }> }) {
    const [shapes, setShapes] = React.useState<{ paths: MapShape[]; outline: string } | null>(null);
    const [hover, setHover] = React.useState<{ shape: MapShape; x: number; y: number } | null>(null);
    const wrapRef = React.useRef<HTMLDivElement>(null);
    const width = 960;
    const height = 470;

    React.useEffect(() => {
        let cancelled = false;
        Promise.all([
            import("d3-geo"),
            import("topojson-client"),
            import("world-atlas/countries-110m.json"),
            import("i18n-iso-countries"),
        ]).then(([geo, topo, atlas, iso]) => {
            if (cancelled) return;
            const world = (atlas.default ?? atlas) as unknown as Parameters<typeof topo.feature>[0];
            const collection = topo.feature(world, (world as any).objects.countries) as unknown as GeoJSON.FeatureCollection;
            const features = collection.features.filter((f) => f.id !== "010"); // no Antarctica
            const projection = geo.geoNaturalEarth1().fitSize([width, height], { type: "FeatureCollection", features });
            const path = geo.geoPath(projection);
            const codes = iso.default ?? iso;
            setShapes({
                outline: path({ type: "Sphere" }) ?? "",
                // A few disputed areas have no ISO id; key them by position instead.
                paths: features.map((f, index) => ({
                    id: f.id === undefined ? `shape-${index}` : String(f.id),
                    alpha2: f.id === undefined ? null : codes.numericToAlpha2(String(f.id)) ?? null,
                    name: String((f.properties as { name?: string } | null)?.name ?? f.id),
                    d: path(f) ?? "",
                })),
            });
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const byCode = new Map(rows.filter((r) => /^[A-Z]{2}$/.test(r.name)).map((r) => [r.name, r.visitors]));
    const max = Math.max(0, ...byCode.values());

    return (
        <div ref={wrapRef} className="world-map" onPointerLeave={() => setHover(null)}>
            {shapes ? (
                <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Map of website visitors by country">
                    <path d={shapes.outline} className="world-sphere" />
                    {shapes.paths.map((shape) => {
                        const value = shape.alpha2 ? byCode.get(shape.alpha2) ?? 0 : 0;
                        const bin = binOf(value, max);
                        return (
                            <path
                                key={shape.id}
                                d={shape.d}
                                className="world-country"
                                style={{ fill: bin < 0 ? "var(--map-empty)" : SEQ[bin] }}
                                onPointerMove={(event) => {
                                    const rect = wrapRef.current?.getBoundingClientRect();
                                    if (rect) setHover({ shape, x: event.clientX - rect.left, y: event.clientY - rect.top });
                                }}
                            />
                        );
                    })}
                </svg>
            ) : (
                <div className="world-map-loading" style={{ aspectRatio: `${width} / ${height}` }} />
            )}
            {hover && (
                <div className="traffic-tooltip" style={{ left: hover.x, top: hover.y, transform: "translate(-50%, calc(-100% - 14px))" }}>
                    <div className="traffic-tooltip-date">{hover.shape.name}</div>
                    <div className="traffic-tooltip-row">
                        <strong>{formatNumber(hover.shape.alpha2 ? byCode.get(hover.shape.alpha2) ?? 0 : 0)}</strong>
                        <span>visitors</span>
                    </div>
                </div>
            )}
            {max > 0 && <RampLegend max={max} unit="visitors" />}
        </div>
    );
}

// --------------------------------------------------------------------------- heatmap

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Page views by weekday × hour (UTC), Monday first. */
export function WeekHeatmap({ grid }: { grid: number[][] }) {
    const [active, setActive] = React.useState<{ day: number; hour: number } | null>(null);
    const max = Math.max(0, ...grid.flat());
    let peak = { day: 0, hour: 0, value: -1 };
    grid.forEach((hours, day) =>
        hours.forEach((value, hour) => {
            if (value > peak.value) peak = { day, hour, value };
        })
    );
    const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
    const dayTotals = grid.map((hours) => hours.reduce((sum, v) => sum + v, 0));
    const busiestDay = dayTotals.indexOf(Math.max(...dayTotals));

    return (
        <div className="heatmap">
            <p className="heatmap-headline">
                Busiest hour: <strong>{WEEKDAYS[peak.day]} {hourLabel(peak.hour)} UTC</strong> · busiest day:{" "}
                <strong>{WEEKDAYS[busiestDay]}</strong>
            </p>
            <div className="heatmap-grid" role="img" aria-label={`Page views by weekday and hour in UTC. Busiest hour is ${WEEKDAYS[peak.day]} ${hourLabel(peak.hour)}.`} onPointerLeave={() => setActive(null)}>
                <span />
                {Array.from({ length: 24 }, (_, hour) => (
                    <span key={hour} className="heatmap-hour">
                        {hour % 6 === 0 ? hourLabel(hour) : ""}
                    </span>
                ))}
                {grid.map((hours, day) => (
                    <React.Fragment key={WEEKDAYS[day]}>
                        <span className="heatmap-day">{WEEKDAYS[day]}</span>
                        {hours.map((value, hour) => {
                            const bin = binOf(value, max);
                            const isActive = active?.day === day && active.hour === hour;
                            return (
                                <span
                                    key={hour}
                                    className={isActive ? "heatmap-cell is-active" : "heatmap-cell"}
                                    style={{ background: bin < 0 ? "var(--map-empty)" : SEQ[bin] }}
                                    onPointerEnter={() => setActive({ day, hour })}
                                />
                            );
                        })}
                    </React.Fragment>
                ))}
            </div>
            <div className="heatmap-foot">
                <span className="heatmap-readout" aria-live="polite">
                    {active
                        ? `${WEEKDAYS[active.day]} ${hourLabel(active.hour)}–${hourLabel((active.hour + 1) % 24)} UTC · ${formatNumber(grid[active.day][active.hour])} page views`
                        : "Hover a cell for its page views"}
                </span>
                <RampLegend max={max} unit="views" />
            </div>
        </div>
    );
}

// --------------------------------------------------------------------------- records

export interface RecordItem {
    emoji: string;
    value: string;
    label: string;
    detail?: string;
}

export function Records({ items }: { items: RecordItem[] }) {
    return (
        <ul className="records">
            {items.map((item, i) => (
                <li key={item.label} className="record" style={{ "--tilt": `${[-2, 1.5, -1, 2, -1.5, 1][i % 6]}deg` } as React.CSSProperties}>
                    <span className="record-emoji" aria-hidden="true">
                        {item.emoji}
                    </span>
                    <span className="record-value">{item.value}</span>
                    <span className="record-label">{item.label}</span>
                    {item.detail && <span className="record-detail">{item.detail}</span>}
                </li>
            ))}
        </ul>
    );
}

// --------------------------------------------------------------------------- community

export interface Community {
    contributors: number;
    top: Array<{ login: string; avatar: string; contributions: number }>;
    mergedPrs: number;
    openPrs: number;
    closedIssues: number;
    openIssues: number;
}

export function CommunityCard({ community, repoUrl }: { community: Community; repoUrl: string }) {
    const numbers = [
        { value: community.contributors, label: "contributors", href: `${repoUrl}/graphs/contributors` },
        { value: community.mergedPrs, label: "merged PRs", href: `${repoUrl}/pulls?q=is%3Apr+is%3Amerged` },
        { value: community.closedIssues, label: "closed issues", href: `${repoUrl}/issues?q=is%3Aissue+is%3Aclosed` },
        { value: community.openPrs + community.openIssues, label: "open PRs & issues", href: `${repoUrl}/pulls` },
    ];
    return (
        <div className="community">
            <div className="community-numbers">
                {numbers.map((n) => (
                    <a key={n.label} href={n.href} target="_blank" rel="noopener noreferrer" className="community-number">
                        <strong>{formatNumber(n.value)}</strong>
                        <span>{n.label}</span>
                    </a>
                ))}
            </div>
            <ul className="avatar-wall" aria-label="Top contributors">
                {community.top.map((person, i) => (
                    <li key={person.login} style={{ "--i": i } as React.CSSProperties}>
                        <a
                            href={`https://github.com/${person.login}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`${person.login} · ${formatNumber(person.contributions)} contributions`}
                        >
                            <img src={`${person.avatar}&s=96`} alt={person.login} width={48} height={48} loading="lazy" decoding="async" />
                        </a>
                    </li>
                ))}
            </ul>
        </div>
    );
}

// --------------------------------------------------------------------------- MCP usage

interface McpUsageStats {
    configured: boolean;
    days: number;
    daily: Array<{ date: string; calls: number; connections: number }>;
    tools: Array<{ name: string; calls: number }>;
    clients: Array<{ name: string; connections: number }>;
}

const MCP_SERIES: ChartSeries[] = [
    { key: "calls", label: "Tool calls", color: "var(--series-1)" },
    { key: "connections", label: "Connections", color: "var(--series-2)" },
];

export function McpUsage({ endpoint }: { endpoint: string }) {
    const [state, setState] = React.useState<{ status: "loading" } | { status: "error" } | { status: "ready"; stats: McpUsageStats }>({
        status: "loading",
    });

    React.useEffect(() => {
        let cancelled = false;
        fetch("/api/mcp-stats")
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
            .then((stats: McpUsageStats) => !cancelled && setState({ status: "ready", stats }))
            .catch(() => !cancelled && setState({ status: "error" }));
        return () => {
            cancelled = true;
        };
    }, []);

    if (state.status === "loading") return <div className="stats-empty stats-empty--loading">Loading agent activity…</div>;
    if (state.status === "error") return <div className="stats-empty">Agent activity is unavailable right now.</div>;

    const { stats } = state;
    const totalCalls = stats.tools.reduce((sum, t) => sum + t.calls, 0);
    if (!stats.configured) {
        return (
            <div className="stats-empty">
                <strong>Agent activity isn't being counted yet.</strong>
                <span>
                    Once it is, every call to <code>{endpoint}</code> is counted by tool and by agent — never the query
                    itself.
                </span>
            </div>
        );
    }
    if (totalCalls + stats.clients.length === 0) {
        return (
            <div className="stats-empty">
                <strong>Counting has just started.</strong>
                <span>
                    Every call to <code>{endpoint}</code> is counted by tool and by agent — never the query itself. The
                    first numbers appear here as agents use it.
                </span>
            </div>
        );
    }

    const rows = stats.daily.slice(stats.daily.findIndex((d) => d.calls + d.connections > 0));
    return (
        <div className="stats-grid">
            <section className="stats-card span-8">
                <header className="stats-card-head">
                    <h3>Agent activity</h3>
                    <span className="stats-card-meta">
                        {formatNumber(totalCalls)} tool calls · {stats.days} days
                    </span>
                </header>
                <TrafficChart rows={rows} series={MCP_SERIES} height={260} label="Daily MCP tool calls and connections" />
                <TrafficTable rows={rows} series={MCP_SERIES} />
            </section>
            <section className="stats-card span-4">
                <header className="stats-card-head">
                    <h3>Agents</h3>
                    <span className="stats-card-meta">connections</span>
                </header>
                <RankList valueLabel="connections" rows={stats.clients.map((c) => ({ key: c.name, name: c.name, value: c.connections }))} />
                <header className="stats-card-head stats-card-head--sub">
                    <h3>Tools</h3>
                    <span className="stats-card-meta">calls</span>
                </header>
                <RankList valueLabel="calls" limit={5} rows={stats.tools.map((t) => ({ key: t.name, name: <code>{t.name}</code>, value: t.calls }))} />
            </section>
        </div>
    );
}


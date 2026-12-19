import * as React from "react";

export interface ChartSeries {
    key: string;
    label: string;
    /** CSS color, normally a var(--series-n) role. */
    color: string;
}

export type ChartRow = { date: string } & Record<string, number | string | undefined>;

const NUMBER = new Intl.NumberFormat("en");
const SHORT_DATE = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const LONG_DATE = new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
});

const SHORT_MONTH = new Intl.DateTimeFormat("en", { month: "short", year: "2-digit", timeZone: "UTC" });
const LONG_MONTH = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });

export type Granularity = "day" | "month";

export function formatDay(date: string, long = false, granularity: Granularity = "day") {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (granularity === "month") return (long ? LONG_MONTH : SHORT_MONTH).format(parsed);
    return (long ? LONG_DATE : SHORT_DATE).format(parsed);
}

export function formatNumber(value: number) {
    return NUMBER.format(value);
}

function niceMax(max: number) {
    if (max <= 0) return { top: 4, step: 1 };
    const rough = max / 4;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? 10 * magnitude;
    return { top: Math.ceil(max / step) * step, step };
}

const MARGIN = { top: 14, right: 84, bottom: 30, left: 44 };

/**
 * Daily line chart: 2px lines, a soft area under the first series, one shared
 * y-axis, direct labels at the line ends, a snapping crosshair with a tooltip
 * (pointer and arrow keys), and an optional dashed last segment for a day that
 * is still in progress.
 */
export function TrafficChart({
    rows,
    series,
    height = 248,
    partialLast = false,
    label,
    granularity = "day",
}: {
    rows: ChartRow[];
    series: ChartSeries[];
    height?: number;
    partialLast?: boolean;
    label: string;
    granularity?: Granularity;
}) {
    const wrapRef = React.useRef<HTMLDivElement>(null);
    const [width, setWidth] = React.useState(0);
    const [active, setActive] = React.useState<number | null>(null);

    React.useLayoutEffect(() => {
        const el = wrapRef.current;
        if (!el) return;
        const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
        observer.observe(el);
        setWidth(Math.round(el.getBoundingClientRect().width));
        return () => observer.disconnect();
    }, []);

    const values = (row: ChartRow, key: string) => Number(row[key] ?? 0);
    const max = Math.max(0, ...rows.flatMap((row) => series.map((s) => values(row, s.key))));
    const { top, step } = niceMax(max);
    const innerW = Math.max(10, width - MARGIN.left - MARGIN.right);
    const innerH = height - MARGIN.top - MARGIN.bottom;
    const x = (i: number) => MARGIN.left + (rows.length <= 1 ? innerW / 2 : (i / (rows.length - 1)) * innerW);
    const y = (v: number) => MARGIN.top + innerH - (v / top) * innerH;

    const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
    const labelEvery = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor(innerW / 64))));

    const pathFor = (key: string, from: number, to: number) =>
        rows
            .slice(from, to + 1)
            .map((row, i) => `${i === 0 ? "M" : "L"}${x(from + i).toFixed(1)},${y(values(row, key)).toFixed(1)}`)
            .join("");
    const solidEnd = partialLast && rows.length > 1 ? rows.length - 2 : rows.length - 1;

    // Direct labels at the right end, nudged apart when they would collide.
    const last = rows[rows.length - 1];
    const endLabels = last
        ? series
              .map((s) => ({ ...s, value: values(last, s.key), y: y(values(last, s.key)) }))
              .sort((a, b) => a.y - b.y)
        : [];
    for (let i = 1; i < endLabels.length; i++) {
        if (endLabels[i].y - endLabels[i - 1].y < 26) endLabels[i].y = endLabels[i - 1].y + 26;
    }

    const pickIndex = (clientX: number) => {
        const rect = wrapRef.current?.getBoundingClientRect();
        if (!rect || rows.length === 0) return;
        const px = clientX - rect.left - MARGIN.left;
        const ratio = rows.length <= 1 ? 0 : px / innerW;
        setActive(Math.min(rows.length - 1, Math.max(0, Math.round(ratio * (rows.length - 1)))));
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (rows.length === 0) return;
        const current = active ?? rows.length - 1;
        if (event.key === "ArrowLeft") setActive(Math.max(0, current - 1));
        else if (event.key === "ArrowRight") setActive(Math.min(rows.length - 1, current + 1));
        else if (event.key === "Home") setActive(0);
        else if (event.key === "End") setActive(rows.length - 1);
        else if (event.key === "Escape") setActive(null);
        else return;
        event.preventDefault();
    };

    const activeRow = active === null ? null : rows[active];
    const tooltipLeft = active === null ? 0 : x(active);
    const flip = tooltipLeft > width - 190;

    return (
        <div
            ref={wrapRef}
            className="traffic-chart"
            style={{ height }}
            tabIndex={0}
            role="img"
            aria-label={`${label}. Use the left and right arrow keys to read each ${granularity}.`}
            onPointerMove={(event) => pickIndex(event.clientX)}
            onPointerLeave={() => setActive(null)}
            onKeyDown={onKeyDown}
            onFocus={() => setActive((value) => value ?? rows.length - 1)}
            onBlur={() => setActive(null)}
        >
            {width > 0 && (
                <svg width={width} height={height} aria-hidden="true">
                    {ticks.map((tick) => (
                        <g key={tick}>
                            <line
                                x1={MARGIN.left}
                                x2={MARGIN.left + innerW}
                                y1={y(tick)}
                                y2={y(tick)}
                                className={tick === 0 ? "traffic-axis" : "traffic-grid"}
                            />
                            <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="traffic-tick">
                                {tick >= 1000 ? `${tick / 1000}k` : tick}
                            </text>
                        </g>
                    ))}
                    {rows.map((row, i) =>
                        i === rows.length - 1 ||
                        (i % labelEvery === 0 && rows.length - 1 - i >= Math.max(2, Math.ceil(labelEvery * 0.75))) ? (
                            <text
                                key={row.date}
                                x={x(i)}
                                y={height - 8}
                                textAnchor={i === rows.length - 1 ? "end" : i === 0 ? "start" : "middle"}
                                className="traffic-tick"
                            >
                                {formatDay(row.date, false, granularity)}
                            </text>
                        ) : null
                    )}

                    {series[0] && rows.length > 1 && (
                        <path
                            d={`${pathFor(series[0].key, 0, rows.length - 1)}L${x(rows.length - 1)},${y(0)}L${x(0)},${y(0)}Z`}
                            fill={series[0].color}
                            className="traffic-area"
                        />
                    )}
                    {series.map((s) => (
                        <g key={s.key}>
                            <path d={pathFor(s.key, 0, solidEnd)} stroke={s.color} className="traffic-line" />
                            {solidEnd < rows.length - 1 && (
                                <path
                                    d={pathFor(s.key, solidEnd, rows.length - 1)}
                                    stroke={s.color}
                                    className="traffic-line traffic-line--partial"
                                />
                            )}
                        </g>
                    ))}

                    {endLabels.map((s) => (
                        <g key={s.key} transform={`translate(${MARGIN.left + innerW + 10}, ${s.y})`}>
                            <line x1={-6} x2={-1} y1={0} y2={0} stroke={s.color} strokeWidth={2} strokeLinecap="round" />
                            <text className="traffic-end-value" dy="-0.15em">
                                {formatNumber(s.value)}
                            </text>
                            <text className="traffic-end-label" dy="1.05em">
                                {s.label}
                            </text>
                        </g>
                    ))}

                    {activeRow && active !== null && (
                        <g>
                            <line
                                x1={x(active)}
                                x2={x(active)}
                                y1={MARGIN.top}
                                y2={MARGIN.top + innerH}
                                className="traffic-crosshair"
                            />
                            {series.map((s) => (
                                <circle
                                    key={s.key}
                                    cx={x(active)}
                                    cy={y(values(activeRow, s.key))}
                                    r={4.5}
                                    fill={s.color}
                                    className="traffic-dot"
                                />
                            ))}
                        </g>
                    )}
                </svg>
            )}

            {activeRow && active !== null && (
                <div
                    className="traffic-tooltip"
                    style={{
                        left: tooltipLeft,
                        top: MARGIN.top,
                        transform: flip ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
                    }}
                >
                    <div className="traffic-tooltip-date">
                        {formatDay(activeRow.date, true, granularity)}
                        {partialLast && active === rows.length - 1 ? " · so far" : ""}
                    </div>
                    {series.map((s) => (
                        <div key={s.key} className="traffic-tooltip-row">
                            <span className="traffic-key" style={{ background: s.color }} />
                            <strong>{formatNumber(values(activeRow, s.key))}</strong>
                            <span>{s.label}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

/** The same rows as a plain table, for screen readers and exact values. */
export function TrafficTable({
    rows,
    series,
    granularity = "day",
}: {
    rows: ChartRow[];
    series: ChartSeries[];
    granularity?: Granularity;
}) {
    return (
        <details className="traffic-table">
            <summary>Show as table</summary>
            <div className="traffic-table-scroll">
                <table>
                    <thead>
                        <tr>
                            <th scope="col">{granularity === "month" ? "Month" : "Day"}</th>
                            {series.map((s) => (
                                <th key={s.key} scope="col">
                                    {s.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {[...rows].reverse().map((row) => (
                            <tr key={row.date}>
                                <th scope="row">{formatDay(row.date, true, granularity)}</th>
                                {series.map((s) => (
                                    <td key={s.key}>{formatNumber(Number(row[s.key] ?? 0))}</td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </details>
    );
}

/** Ranked list with an inline magnitude bar (one hue, so no legend needed). */
export function RankList({
    rows: allRows,
    valueLabel,
    empty = "No data yet",
    limit = 8,
}: {
    rows: Array<{ name: React.ReactNode; key: string; value: number; secondary?: number; href?: string }>;
    valueLabel: string;
    empty?: string;
    limit?: number;
}) {
    const rows = allRows.slice(0, limit);
    const max = Math.max(1, ...rows.map((row) => row.value));
    if (rows.length === 0) return <p className="rank-empty">{empty}</p>;
    return (
        <ol className="rank-list">
            {rows.map((row) => {
                const name = row.href ? (
                    <a href={row.href} target="_blank" rel="noopener noreferrer">
                        {row.name}
                    </a>
                ) : (
                    row.name
                );
                return (
                    <li key={row.key} className="rank-row">
                        <span className="rank-bar" style={{ width: `${(row.value / max) * 100}%` }} aria-hidden="true" />
                        <span className="rank-name">{name}</span>
                        <span className="rank-value" title={`${formatNumber(row.value)} ${valueLabel}`}>
                            {formatNumber(row.value)}
                            {row.secondary !== undefined && (
                                <span className="rank-secondary"> · {formatNumber(row.secondary)}</span>
                            )}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

const SHARE_COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)"];

/** One 100% bar split into shares, with a legend that names each part. */
export function ShareBar({ rows }: { rows: Array<{ key: string; label: string; value: number }> }) {
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    if (total === 0) return null;
    const parts = rows.slice(0, SHARE_COLORS.length);
    const percent = (value: number) => Math.round((value / total) * 100);
    return (
        <div className="share">
            <div className="share-bar" role="img" aria-label={parts.map((p) => `${p.label} ${percent(p.value)}%`).join(", ")}>
                {parts.map((part, i) => (
                    <span
                        key={part.key}
                        className="share-segment"
                        style={{ flexGrow: part.value, background: SHARE_COLORS[i] }}
                        title={`${part.label}: ${formatNumber(part.value)} (${percent(part.value)}%)`}
                    />
                ))}
            </div>
            <ul className="share-legend">
                {parts.map((part, i) => (
                    <li key={part.key}>
                        <span className="share-swatch" style={{ background: SHARE_COLORS[i] }} aria-hidden="true" />
                        <strong>{percent(part.value)}%</strong> {part.label}
                    </li>
                ))}
            </ul>
        </div>
    );
}

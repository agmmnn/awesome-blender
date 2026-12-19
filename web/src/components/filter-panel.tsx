import { Check, ChevronRight, RotateCcw, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import * as React from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
    DIRECTORY_DATA,
    getCategoryTitle,
    getSectionTitle,
    getSubgroupTitle,
    type DirectoryCategory,
    type DirectorySectionId,
    type LocaleBundle,
} from "@/lib/catalog";
import type { LandingCopy } from "@/lib/landing-copy";
import type { UiCopy } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type PriceFilter = "all" | "free" | "paid";
export type PlatformFilter =
    "all" | "extensions" | "github" | "open-source" | "superhive" | "gumroad";
export type LicenseFilter = "all" | "gpl" | "mit" | "zero" | "cc";
export type InstallFilter =
    | "all"
    | "extensions"
    | "github-release"
    | "standalone"
    | "marketplace"
    | "zip"
    | "web"
    | "pip";
export type EngineFilter = "all" | "unity" | "unreal" | "godot";
export type AgentFilter = "all" | "mcp" | "cli" | "headless" | "python_api";
export type BlenderFilter = "all" | "4.2" | "4.5" | "5.0";
export const INSTALL_FILTERS: InstallFilter[] = [
    "extensions", "github-release", "standalone", "marketplace", "zip", "web", "pip",
];
export const ENGINE_FILTERS: EngineFilter[] = ["unity", "unreal", "godot"];
export const AGENT_FILTERS: AgentFilter[] = ["mcp", "cli", "headless", "python_api"];
export const BLENDER_FILTERS: BlenderFilter[] = ["4.2", "4.5", "5.0"];

export interface FilterPatch {
    section?: DirectorySectionId;
    category?: string;
    subgroup?: string;
    price?: PriceFilter;
    platform?: PlatformFilter;
    license?: LicenseFilter;
    recent?: boolean;
    install?: InstallFilter;
    engine?: EngineFilter;
    agent?: AgentFilter;
    blender?: BlenderFilter;
}

export interface FilterPanelProps {
    categories: DirectoryCategory[];
    selectedCategory: DirectoryCategory | null;
    activeSection: "all" | DirectorySectionId;
    activeCategory: string;
    activeSubgroup: string;
    activePrice: PriceFilter;
    activePlatform: PlatformFilter;
    activeLicense: LicenseFilter;
    activeRecent: boolean;
    activeInstall: InstallFilter;
    activeEngine: EngineFilter;
    activeAgent: AgentFilter;
    activeBlender: BlenderFilter;
    hasActiveFilters: boolean;
    copy: UiCopy;
    landing: LandingCopy;
    localeBundle: LocaleBundle | null;
    onUpdate: (patch: FilterPatch) => void;
    onReset: () => void;
}

const PLATFORM_COUNTS = {
    extensions: DIRECTORY_DATA.extensionsCount,
    github: DIRECTORY_DATA.items.filter((item) => item.githubRepo).length,
    "open-source": DIRECTORY_DATA.openSourceCount,
    superhive: DIRECTORY_DATA.items.filter((item) =>
        item.platforms.includes("superhive")
    ).length,
    gumroad: DIRECTORY_DATA.items.filter((item) =>
        item.platforms.includes("gumroad")
    ).length,
};

const LICENSE_COUNTS = {
    gpl: DIRECTORY_DATA.items.filter((item) => item.licenses.includes("gpl"))
        .length,
    mit: DIRECTORY_DATA.items.filter((item) => item.licenses.includes("mit"))
        .length,
    zero: DIRECTORY_DATA.items.filter((item) => item.licenses.includes("zero"))
        .length,
    cc: DIRECTORY_DATA.items.filter(
        (item) => item.licenses.includes("cc") || item.licenses.includes("by")
    ).length,
};

function GroupHeading({ children }: { children: ReactNode }) {
    return <h3 className="filter-heading mb-3 px-0.5">{children}</h3>;
}

/** Blender-style collapsible panel: ▸ header, body slides open. */
function Panel({
    id,
    title,
    open,
    onToggle,
    badge,
    children,
}: {
    id: string;
    title: string;
    open: boolean;
    onToggle: () => void;
    badge?: string | null;
    children: ReactNode;
}) {
    const bodyId = `filter-panel-${id}`;
    return (
        <section className="bpanel" data-open={open || undefined}>
            <button
                type="button"
                className="bpanel-header"
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={onToggle}
            >
                <ChevronRight className="bpanel-chevron" aria-hidden="true" />
                <span className="bpanel-title">{title}</span>
                {badge && <span className="bpanel-badge">{badge}</span>}
            </button>
            <div id={bodyId} className="bpanel-body" inert={!open}>
                <div className="bpanel-inner">{children}</div>
            </div>
        </section>
    );
}

interface EnumOption<T extends string> {
    value: T;
    label: string;
    count: number;
}

/**
 * Blender-style enum row: joined buttons, one active. Clicking the active
 * button clears it back to `fallback` ("all").
 */
function EnumRow<T extends string>({
    label,
    options,
    value,
    fallback,
    columns,
    onChange,
}: {
    label: string;
    options: EnumOption<T>[];
    value: T;
    fallback: T;
    columns: number;
    onChange: (next: T) => void;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className="benum"
            style={{ "--benum-cols": columns } as React.CSSProperties}
        >
            {options.map((option, index) => {
                const active = value === option.value;
                const remainder = options.length % columns;
                const span =
                    remainder !== 0 && index === options.length - 1 ? columns - remainder + 1 : 1;
                return (
                    <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={option.count === 0 && !active}
                        title={`${option.label} · ${option.count}`}
                        onClick={() => onChange(active ? fallback : option.value)}
                        className={cn("benum-cell", active && "is-active")}
                        style={span > 1 ? { gridColumn: `span ${span}` } : undefined}
                    >
                        <span className="benum-label">{option.label}</span>
                        <span className="benum-count">{option.count}</span>
                    </button>
                );
            })}
        </div>
    );
}

function countWhere(test: (item: (typeof DIRECTORY_DATA.items)[number]) => boolean) {
    let count = 0;
    for (const item of DIRECTORY_DATA.items) if (test(item)) count += 1;
    return count;
}

export function compareBlenderVersions(a: string, b: string) {
    const pa = a.split(".").map(Number);
    const pb = b.split(".").map(Number);
    for (let index = 0; index < Math.max(pa.length, pb.length); index += 1) {
        const diff = (pa[index] ?? 0) - (pb[index] ?? 0);
        if (diff !== 0) return diff;
    }
    return 0;
}

/** Extra enrichment filters, applied on top of the base directory filter. */
export function matchesEnrichmentFilters(
    item: (typeof DIRECTORY_DATA.items)[number],
    filters: {
        install: InstallFilter;
        engine: EngineFilter;
        agent: AgentFilter;
        blender: BlenderFilter;
    }
) {
    if (filters.install !== "all" && item.install !== filters.install) return false;
    if (filters.engine !== "all" && !item.engines?.includes(filters.engine)) return false;
    if (filters.agent !== "all" && !item.agent?.includes(filters.agent)) return false;
    if (filters.blender !== "all") {
        if (!item.blenderMin) return false;
        if (compareBlenderVersions(item.blenderMin, filters.blender) > 0) return false;
    }
    return true;
}

const INSTALL_OPTIONS: Array<{ value: Exclude<InstallFilter, "all">; label: string }> = [
    { value: "extensions", label: "Extensions" },
    { value: "github-release", label: "GitHub" },
    { value: "standalone", label: "Standalone" },
    { value: "marketplace", label: "Market" },
    { value: "zip", label: "Zip" },
    { value: "web", label: "Web" },
    { value: "pip", label: "pip" },
];
const ENGINE_OPTIONS: Array<{ value: Exclude<EngineFilter, "all">; label: string }> = [
    { value: "unity", label: "Unity" },
    { value: "unreal", label: "Unreal" },
    { value: "godot", label: "Godot" },
];
const AGENT_OPTIONS: Array<{ value: Exclude<AgentFilter, "all">; label: string }> = [
    { value: "mcp", label: "MCP" },
    { value: "cli", label: "CLI" },
    { value: "headless", label: "Headless" },
    { value: "python_api", label: "Python API" },
];
const BLENDER_OPTIONS: Array<Exclude<BlenderFilter, "all">> = ["4.2", "4.5", "5.0"];

const ENRICHMENT_COUNTS = {
    install: Object.fromEntries(
        INSTALL_OPTIONS.map((o) => [o.value, countWhere((item) => item.install === o.value)])
    ) as Record<string, number>,
    engine: Object.fromEntries(
        ENGINE_OPTIONS.map((o) => [o.value, countWhere((item) => Boolean(item.engines?.includes(o.value)))])
    ) as Record<string, number>,
    agent: Object.fromEntries(
        AGENT_OPTIONS.map((o) => [o.value, countWhere((item) => Boolean(item.agent?.includes(o.value)))])
    ) as Record<string, number>,
    blender: Object.fromEntries(
        BLENDER_OPTIONS.map((v) => [
            v,
            countWhere((item) => Boolean(item.blenderMin) && compareBlenderVersions(item.blenderMin!, v) <= 0),
        ])
    ) as Record<string, number>,
};

function FilterOption({
    active,
    checked = active,
    label,
    count,
    onClick,
    small = false,
    title,
    control = "checkbox",
}: {
    active: boolean;
    checked?: boolean;
    label: string;
    count: number;
    onClick: () => void;
    small?: boolean;
    title?: string;
    control?: "checkbox" | "radio";
}) {
    const isRadio = control === "radio";
    return (
        <button
            type="button"
            {...(isRadio
                ? { role: "radio" as const, "aria-checked": checked }
                : { "aria-pressed": active })}
            title={title ?? label}
            onClick={onClick}
            className={cn(
                "filter-option flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left transition-colors",
                small ? "py-1 text-[12px] leading-snug" : "py-[6px] text-[13px]",
                active && "is-active"
            )}
        >
            <span
                className={cn(
                    "filter-option-mark grid size-3.5 shrink-0 place-items-center border transition-colors",
                    isRadio ? "rounded-full" : "rounded-[4px]"
                )}
            >
                {active &&
                    (isRadio ? (
                        <span className="filter-option-dot block size-[6px] rounded-full" />
                    ) : (
                        <Check className="size-2.5" strokeWidth={3.2} />
                    ))}
            </span>
            <span className="min-w-0 flex-1 truncate">{label}</span>
            <span className="shrink-0 text-[10.5px] font-normal tabular-nums text-muted-foreground">
                {count}
            </span>
        </button>
    );
}

function FilterBody({
    categories,
    selectedCategory,
    activeSection,
    activeCategory,
    activeSubgroup,
    activePrice,
    activePlatform,
    activeLicense,
    activeRecent,
    activeInstall,
    activeEngine,
    activeAgent,
    activeBlender,
    copy,
    landing,
    localeBundle,
    onUpdate,
    showSections = false,
}: Omit<FilterPanelProps, "hasActiveFilters" | "onReset"> & {
    showSections?: boolean;
}) {
    const [open, setOpen] = React.useState<Record<string, boolean>>(() => ({
        sections: true,
        categories: true,
        pricing: true,
        source: activePlatform !== "all",
        license: activeLicense !== "all",
        install: activeInstall !== "all",
        engine: activeEngine !== "all",
        agent: activeAgent !== "all",
        blender: activeBlender !== "all",
    }));
    const toggle = (id: string) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }));

    const categoryList =
        activeSection === "all"
            ? [...categories]
                  .sort((a, b) => b.itemCount - a.itemCount)
                  .slice(0, 7)
            : categories;

    const subgroupCounts = new Map<string, number>();
    if (selectedCategory) {
        for (const item of DIRECTORY_DATA.items) {
            if (
                item.sectionId === selectedCategory.sectionId &&
                item.categorySlug === selectedCategory.slug &&
                item.subgroupId
            ) {
                subgroupCounts.set(
                    item.subgroupId,
                    (subgroupCounts.get(item.subgroupId) ?? 0) + 1
                );
            }
        }
    }

    const priceOptions: EnumOption<PriceFilter>[] = [
        { value: "free", label: copy.freeBadge, count: DIRECTORY_DATA.items.filter((i) => i.isFree).length },
        { value: "paid", label: copy.paidBadge, count: DIRECTORY_DATA.items.filter((i) => i.isPaid).length },
    ];
    const sourceOptions: EnumOption<PlatformFilter>[] = [
        { value: "extensions", label: "Extensions", count: PLATFORM_COUNTS.extensions },
        { value: "github", label: "GitHub", count: PLATFORM_COUNTS.github },
        { value: "superhive", label: "Superhive", count: PLATFORM_COUNTS.superhive },
        { value: "gumroad", label: "Gumroad", count: PLATFORM_COUNTS.gumroad },
        // Last cell spans the full row, so the longest label goes here.
        { value: "open-source", label: copy.openSource, count: PLATFORM_COUNTS["open-source"] },
    ];
    const licenseOptions: EnumOption<LicenseFilter>[] = [
        { value: "gpl", label: "GPL", count: LICENSE_COUNTS.gpl },
        { value: "mit", label: "MIT", count: LICENSE_COUNTS.mit },
        { value: "zero", label: "CC0", count: LICENSE_COUNTS.zero },
        { value: "cc", label: "CC-BY", count: LICENSE_COUNTS.cc },
    ];
    const labelOf = <T extends string>(options: EnumOption<T>[], value: T) =>
        options.find((option) => option.value === value)?.label ?? null;
    const installOptions = INSTALL_OPTIONS.map((o) => ({ ...o, count: ENRICHMENT_COUNTS.install[o.value] ?? 0 }));
    const engineOptions = ENGINE_OPTIONS.map((o) => ({ ...o, count: ENRICHMENT_COUNTS.engine[o.value] ?? 0 }));
    const agentOptions = AGENT_OPTIONS.map((o) => ({ ...o, count: ENRICHMENT_COUNTS.agent[o.value] ?? 0 }));
    const blenderOptions = BLENDER_OPTIONS.map((v) => ({
        value: v,
        label: `${v}+`,
        count: ENRICHMENT_COUNTS.blender[v] ?? 0,
    }));

    return (
        <div className="bpanels">
            {showSections && (
                <Panel
                    id="sections"
                    title={landing.discoveryTitle}
                    open={open.sections}
                    onToggle={() => toggle("sections")}
                >
                    <div className="space-y-0.5" role="radiogroup" aria-label="Primary sections">
                        {[
                            { id: "all" as const, label: copy.all, count: DIRECTORY_DATA.totalCount },
                            ...DIRECTORY_DATA.sections.map((sec) => ({
                                id: sec.id,
                                label: getSectionTitle(sec, localeBundle),
                                count: sec.itemCount,
                            })),
                        ].map((option) => (
                            <FilterOption
                                key={option.id}
                                control="radio"
                                active={option.id !== "all" && activeSection === option.id}
                                checked={activeSection === option.id}
                                label={option.label}
                                count={option.count}
                                onClick={() =>
                                    onUpdate({
                                        section: option.id === "all" ? undefined : option.id,
                                        category: undefined,
                                        subgroup: undefined,
                                    })
                                }
                            />
                        ))}
                    </div>
                </Panel>
            )}

            <Panel
                id="categories"
                title={activeSection === "all" ? landing.topCategoriesTitle : landing.categoriesTitle}
                open={open.categories}
                onToggle={() => toggle("categories")}
                badge={selectedCategory ? getCategoryTitle(selectedCategory, localeBundle) : null}
            >
                <div className="space-y-0.5">
                    {categoryList.map((cat) => {
                        const isActive =
                            activeCategory === cat.slug && activeSection === cat.sectionId;
                        const catLabel = getCategoryTitle(cat, localeBundle);
                        return (
                            <div key={cat.id}>
                                <FilterOption
                                    active={isActive}
                                    label={catLabel}
                                    count={cat.itemCount}
                                    onClick={() =>
                                        onUpdate(
                                            isActive
                                                ? { category: undefined, subgroup: undefined }
                                                : {
                                                      section: cat.sectionId,
                                                      category: cat.slug,
                                                      subgroup: undefined,
                                                  }
                                        )
                                    }
                                />
                                {isActive && selectedCategory && selectedCategory.subgroups.length > 0 && (
                                    <div className="ml-4 mt-0.5 space-y-0.5 border-l border-border pl-2">
                                        {selectedCategory.subgroups.map((sg) => (
                                            <FilterOption
                                                key={sg.id}
                                                small
                                                active={activeSubgroup === sg.id}
                                                label={getSubgroupTitle(selectedCategory.id, sg, localeBundle)}
                                                count={subgroupCounts.get(sg.id) ?? 0}
                                                onClick={() =>
                                                    onUpdate({
                                                        subgroup:
                                                            activeSubgroup === sg.id ? undefined : sg.id,
                                                    })
                                                }
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </Panel>

            <Panel
                id="pricing"
                title={landing.pricingTitle}
                open={open.pricing}
                onToggle={() => toggle("pricing")}
                badge={labelOf(priceOptions, activePrice) ?? (activeRecent ? landing.newArrivals : null)}
            >
                <EnumRow
                    label={landing.pricingTitle}
                    options={priceOptions}
                    value={activePrice}
                    fallback="all"
                    columns={2}
                    onChange={(price) => onUpdate({ price })}
                />
                <div className="mt-1.5">
                    <FilterOption
                        active={activeRecent}
                        label={landing.newArrivals}
                        count={DIRECTORY_DATA.newCount}
                        onClick={() => onUpdate({ recent: !activeRecent })}
                    />
                </div>
            </Panel>

            <Panel
                id="source"
                title={landing.sourcesTitle}
                open={open.source}
                onToggle={() => toggle("source")}
                badge={labelOf(sourceOptions, activePlatform)}
            >
                <EnumRow
                    label={landing.sourcesTitle}
                    options={sourceOptions}
                    value={activePlatform}
                    fallback="all"
                    columns={2}
                    onChange={(platform) => onUpdate({ platform })}
                />
            </Panel>

            <Panel
                id="license"
                title={landing.licensesTitle}
                open={open.license}
                onToggle={() => toggle("license")}
                badge={labelOf(licenseOptions, activeLicense)}
            >
                <EnumRow
                    label={landing.licensesTitle}
                    options={licenseOptions}
                    value={activeLicense}
                    fallback="all"
                    columns={2}
                    onChange={(license) => onUpdate({ license })}
                />
            </Panel>

            <Panel
                id="install"
                title={landing.installTitle}
                open={open.install}
                onToggle={() => toggle("install")}
                badge={labelOf(installOptions, activeInstall)}
            >
                <EnumRow
                    label={landing.installTitle}
                    options={installOptions}
                    value={activeInstall}
                    fallback="all"
                    columns={2}
                    onChange={(install) => onUpdate({ install })}
                />
            </Panel>

            <Panel
                id="agent"
                title={landing.agentTitle}
                open={open.agent}
                onToggle={() => toggle("agent")}
                badge={labelOf(agentOptions, activeAgent)}
            >
                <EnumRow
                    label={landing.agentTitle}
                    options={agentOptions}
                    value={activeAgent}
                    fallback="all"
                    columns={2}
                    onChange={(agent) => onUpdate({ agent })}
                />
            </Panel>

            <Panel
                id="engine"
                title={landing.engineTitle}
                open={open.engine}
                onToggle={() => toggle("engine")}
                badge={labelOf(engineOptions, activeEngine)}
            >
                <EnumRow
                    label={landing.engineTitle}
                    options={engineOptions}
                    value={activeEngine}
                    fallback="all"
                    columns={3}
                    onChange={(engine) => onUpdate({ engine })}
                />
            </Panel>

            <Panel
                id="blender"
                title={landing.blenderTitle}
                open={open.blender}
                onToggle={() => toggle("blender")}
                badge={activeBlender !== "all" ? `${activeBlender}+` : null}
            >
                <EnumRow
                    label={landing.blenderTitle}
                    options={blenderOptions}
                    value={activeBlender}
                    fallback="all"
                    columns={3}
                    onChange={(blender) => onUpdate({ blender })}
                />
            </Panel>
        </div>
    );
}

function PanelHeading({
    landing,
    copy,
    hasActiveFilters,
    onReset,
}: Pick<
    FilterPanelProps,
    "landing" | "copy" | "hasActiveFilters" | "onReset"
>) {
    return (
        <div className="mb-5 flex items-baseline justify-between gap-2">
            <h2 className="font-editorial text-[22px] font-bold tracking-[-0.015em] text-foreground">
                {landing.filtersTitle}
            </h2>
            {hasActiveFilters && (
                <button
                    type="button"
                    onClick={onReset}
                    className="pressable text-brand inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-semibold underline-offset-4 hover:underline"
                >
                    <RotateCcw className="size-3" aria-hidden="true" />
                    {copy.reset}
                </button>
            )}
        </div>
    );
}

export function FilterSidebar(props: FilterPanelProps) {
    return (
        <aside className="filter-rail sticky top-[136px] hidden max-h-[calc(100dvh-152px)] w-[244px] shrink-0 self-start overflow-y-auto border-r border-border/70 pb-3 pr-5 xl:block">
            <PanelHeading
                landing={props.landing}
                copy={props.copy}
                hasActiveFilters={props.hasActiveFilters}
                onReset={props.onReset}
            />
            <FilterBody {...props} />
        </aside>
    );
}

interface MobileFilterSheetProps extends FilterPanelProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    resultCount: number;
}

export function MobileFilterSheet({
    open,
    onOpenChange,
    resultCount,
    ...props
}: MobileFilterSheetProps) {
    return (
        <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="filter-overlay" />
                <DialogPrimitive.Content
                    className="filter-sheet"
                    aria-describedby={undefined}
                >
                    <div className="flex shrink-0 justify-center pb-1 pt-2.5 sm:hidden">
                        <span className="sheet-handle" />
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-4 pt-2 sm:pt-6">
                        <DialogPrimitive.Title className="font-editorial text-[24px] font-bold tracking-[-0.02em]">
                            {props.landing.filtersTitle}
                        </DialogPrimitive.Title>
                        <div className="flex items-center gap-2">
                            {props.hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={props.onReset}
                                    className="pressable text-brand inline-flex cursor-pointer items-center gap-1 text-xs font-semibold underline-offset-4 hover:underline"
                                >
                                    <RotateCcw
                                        className="size-3"
                                        aria-hidden="true"
                                    />
                                    {props.copy.reset}
                                </button>
                            )}
                            <DialogPrimitive.Close asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={props.copy.close}
                                >
                                    <X className="size-4" />
                                </Button>
                            </DialogPrimitive.Close>
                        </div>
                    </div>

                    <div className="filter-rail flex-1 overflow-y-auto px-5 pb-6 pt-1">
                        <FilterBody {...props} showSections />
                    </div>

                    <div className="shrink-0 border-t border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                        <Button
                            type="button"
                            size="lg"
                            onClick={() => onOpenChange(false)}
                            className="h-11 w-full rounded-xl text-sm font-semibold"
                        >
                            {props.landing.closeFilters}
                            <span className="rounded-md bg-primary-foreground/15 px-1.5 py-0.5 text-xs font-bold tabular-nums">
                                {resultCount}
                            </span>
                        </Button>
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

import { Check, RotateCcw, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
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

export interface FilterPatch {
    section?: DirectorySectionId;
    category?: string;
    subgroup?: string;
    price?: PriceFilter;
    platform?: PlatformFilter;
    license?: LicenseFilter;
    recent?: boolean;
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
    copy,
    landing,
    localeBundle,
    onUpdate,
    showSections = false,
}: Omit<FilterPanelProps, "hasActiveFilters" | "onReset"> & {
    showSections?: boolean;
}) {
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

    const priceOptions: Array<{ value: PriceFilter; label: string }> = [
        { value: "all", label: copy.all },
        { value: "free", label: copy.freeBadge },
        { value: "paid", label: copy.paidBadge },
    ];

    const sourceOptions: Array<{
        value: PlatformFilter;
        label: string;
        count: number;
    }> = [
        {
            value: "all",
            label: copy.sourcesAll,
            count: DIRECTORY_DATA.totalCount,
        },
        {
            value: "extensions",
            label: landing.sourceExtensions,
            count: PLATFORM_COUNTS.extensions,
        },
        { value: "github", label: "GitHub", count: PLATFORM_COUNTS.github },
        {
            value: "open-source",
            label: copy.openSource,
            count: PLATFORM_COUNTS["open-source"],
        },
        {
            value: "superhive",
            label: "Superhive",
            count: PLATFORM_COUNTS.superhive,
        },
        { value: "gumroad", label: "Gumroad", count: PLATFORM_COUNTS.gumroad },
    ];

    const licenseOptions: Array<{
        value: LicenseFilter;
        label: string;
        count: number;
    }> = [
        { value: "all", label: copy.all, count: DIRECTORY_DATA.totalCount },
        { value: "gpl", label: "GPL", count: LICENSE_COUNTS.gpl },
        { value: "mit", label: "MIT", count: LICENSE_COUNTS.mit },
        { value: "zero", label: "CC0", count: LICENSE_COUNTS.zero },
        { value: "cc", label: "CC / CC-BY", count: LICENSE_COUNTS.cc },
    ];

    return (
        <div className="space-y-6">
            {showSections && (
                <>
                    <section aria-label="Primary sections">
                        <GroupHeading>{landing.discoveryTitle}</GroupHeading>
                        <div className="space-y-0.5">
                            {[
                                { id: "all" as const, label: copy.all },
                                ...DIRECTORY_DATA.sections.map((sec) => ({
                                    id: sec.id,
                                    label: getSectionTitle(sec, localeBundle),
                                })),
                            ].map((option) => {
                                const isActive = activeSection === option.id;
                                const count =
                                    option.id === "all"
                                        ? DIRECTORY_DATA.totalCount
                                        : (DIRECTORY_DATA.sections.find(
                                              (s) => s.id === option.id
                                          )?.itemCount ?? 0);
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        aria-pressed={isActive}
                                        onClick={() =>
                                            onUpdate({
                                                section:
                                                    option.id === "all"
                                                        ? undefined
                                                        : option.id,
                                                category: undefined,
                                                subgroup: undefined,
                                            })
                                        }
                                        className="filter-link filter-link--brand flex w-full cursor-pointer items-center justify-between gap-2 py-[6px] text-left text-[13px]"
                                    >
                                        <span className="flex min-w-0 items-center gap-2.5">
                                            <span
                                                className={cn(
                                                    "size-1 shrink-0 rounded-full bg-primary transition-opacity",
                                                    isActive
                                                        ? "opacity-100"
                                                        : "opacity-0"
                                                )}
                                            />
                                            <span className="truncate">
                                                {option.label}
                                            </span>
                                        </span>
                                        <span className="shrink-0 text-[11px] font-normal tabular-nums text-muted-foreground">
                                            {count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                    <div className="filter-divider" />
                </>
            )}

            <section aria-label={landing.categoriesTitle}>
                <GroupHeading>
                    {activeSection === "all"
                        ? landing.topCategoriesTitle
                        : landing.categoriesTitle}
                </GroupHeading>
                <div className="space-y-0.5">
                    {categoryList.map((cat) => {
                        const isActive =
                            activeCategory === cat.slug &&
                            activeSection === cat.sectionId;
                        const catLabel = getCategoryTitle(cat, localeBundle);
                        return (
                            <div key={cat.id}>
                                <button
                                    type="button"
                                    aria-pressed={isActive}
                                    title={catLabel}
                                    onClick={() =>
                                        onUpdate(
                                            isActive
                                                ? {
                                                      category: undefined,
                                                      subgroup: undefined,
                                                  }
                                                : {
                                                      section: cat.sectionId,
                                                      category: cat.slug,
                                                      subgroup: undefined,
                                                  }
                                        )
                                    }
                                    className="filter-link flex w-full cursor-pointer items-center justify-between gap-2 py-[6px] text-left text-[13px]"
                                >
                                    <span className="flex min-w-0 items-center gap-2.5">
                                        <span
                                            className={cn(
                                                "size-1 shrink-0 rounded-full bg-primary transition-opacity",
                                                isActive
                                                    ? "opacity-100"
                                                    : "opacity-0"
                                            )}
                                        />
                                        <span className="truncate">
                                            {catLabel}
                                        </span>
                                    </span>
                                    <span className="shrink-0 text-[11px] font-normal tabular-nums text-muted-foreground">
                                        {cat.itemCount}
                                    </span>
                                </button>

                                {isActive &&
                                    selectedCategory &&
                                    selectedCategory.subgroups.length > 0 && (
                                        <div className="ml-[3px] mt-1 space-y-0.5 border-l border-border py-0.5 pl-3">
                                            {selectedCategory.subgroups.map(
                                                (sg) => {
                                                    const subActive =
                                                        activeSubgroup ===
                                                        sg.id;
                                                    return (
                                                        <button
                                                            key={sg.id}
                                                            type="button"
                                                            aria-pressed={
                                                                subActive
                                                            }
                                                            onClick={() =>
                                                                onUpdate({
                                                                    subgroup:
                                                                        subActive
                                                                            ? undefined
                                                                            : sg.id,
                                                                })
                                                            }
                                                            className={cn(
                                                                "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md py-1 text-left text-[12px] leading-snug transition-colors",
                                                                subActive
                                                                    ? "font-semibold text-primary"
                                                                    : "font-normal text-muted-foreground hover:text-foreground"
                                                            )}
                                                        >
                                                            <span className="line-clamp-2">
                                                                {getSubgroupTitle(
                                                                    selectedCategory.id,
                                                                    sg,
                                                                    localeBundle
                                                                )}
                                                            </span>
                                                            <span className="shrink-0 text-[10px] tabular-nums opacity-70">
                                                                {subgroupCounts.get(
                                                                    sg.id
                                                                ) ?? 0}
                                                            </span>
                                                        </button>
                                                    );
                                                }
                                            )}
                                        </div>
                                    )}
                            </div>
                        );
                    })}
                </div>
            </section>

            <div className="filter-divider" />

            <section aria-label={landing.pricingTitle}>
                <GroupHeading>{landing.pricingTitle}</GroupHeading>
                <div
                    className="flex items-center gap-5"
                    role="group"
                    aria-label={landing.pricingTitle}
                >
                    {priceOptions.map((option) => {
                        const isActive = activePrice === option.value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() =>
                                    onUpdate({ price: option.value })
                                }
                                className={cn(
                                    "cursor-pointer border-b-2 pb-1 text-[13px] transition-colors",
                                    isActive
                                        ? "border-primary font-semibold text-foreground"
                                        : "border-transparent font-medium text-muted-foreground hover:text-foreground"
                                )}
                            >
                                {option.label}
                            </button>
                        );
                    })}
                </div>

                <button
                    type="button"
                    aria-pressed={activeRecent}
                    onClick={() => onUpdate({ recent: !activeRecent })}
                    className="mt-3.5 flex w-full cursor-pointer items-center justify-between gap-2 text-left text-[13px] text-foreground/80 transition-colors hover:text-foreground"
                >
                    <span className="flex items-center gap-2.5">
                        <span
                            className={cn(
                                "grid size-4 shrink-0 place-items-center rounded-[4px] border transition-colors",
                                activeRecent
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-input bg-transparent"
                            )}
                        >
                            {activeRecent && (
                                <Check className="size-3" strokeWidth={3} />
                            )}
                        </span>
                        <span>{landing.newArrivals}</span>
                    </span>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                        {DIRECTORY_DATA.newCount}
                    </span>
                </button>
            </section>

            <div className="filter-divider" />

            <section aria-label={landing.sourcesTitle}>
                <GroupHeading>{landing.sourcesTitle}</GroupHeading>
                <div
                    className="space-y-0.5"
                    role="group"
                    aria-label={landing.sourcesTitle}
                >
                    {sourceOptions.map((option) => {
                        const isActive = activePlatform === option.value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() =>
                                    onUpdate({ platform: option.value })
                                }
                                className={cn(
                                    "flex w-full cursor-pointer items-center justify-between gap-3 py-[6px] text-left text-[13px] transition-colors",
                                    isActive
                                        ? "font-semibold text-foreground"
                                        : "font-medium text-foreground/75 hover:text-foreground"
                                )}
                            >
                                <span className="flex min-w-0 items-center gap-2.5">
                                    <span
                                        className={cn(
                                            "grid size-3.5 shrink-0 place-items-center rounded-full border transition-colors",
                                            isActive
                                                ? "border-primary"
                                                : "border-input"
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                "size-1.5 rounded-full bg-primary transition-opacity",
                                                isActive
                                                    ? "opacity-100"
                                                    : "opacity-0"
                                            )}
                                        />
                                    </span>
                                    <span className="truncate">
                                        {option.label}
                                    </span>
                                </span>
                                <span className="shrink-0 text-[11px] font-normal tabular-nums text-muted-foreground">
                                    {option.count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </section>

            <div className="filter-divider" />

            <section aria-label={landing.licensesTitle}>
                <GroupHeading>{landing.licensesTitle}</GroupHeading>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                    {licenseOptions.map((option) => {
                        const isActive = activeLicense === option.value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() =>
                                    onUpdate({ license: option.value })
                                }
                                className="filter-link flex cursor-pointer items-baseline gap-1.5 text-[13px]"
                            >
                                <span>{option.label}</span>
                                <span className="text-[10.5px] font-normal tabular-nums opacity-70">
                                    {option.count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </section>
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
        <aside className="filter-rail sticky top-[136px] hidden max-h-[calc(100dvh-152px)] w-[226px] shrink-0 self-start overflow-y-auto border-r border-border/70 pb-3 pr-6 xl:block">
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

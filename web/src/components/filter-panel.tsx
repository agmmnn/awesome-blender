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

    const priceOptions: Array<{ value: PriceFilter; label: string; count: number }> = [
        { value: "all", label: copy.all, count: DIRECTORY_DATA.totalCount },
        { value: "free", label: copy.freeBadge, count: DIRECTORY_DATA.items.filter((i) => i.isFree).length },
        { value: "paid", label: copy.paidBadge, count: DIRECTORY_DATA.items.filter((i) => i.isPaid).length },
    ];

    const sourceOptions: Array<{ value: PlatformFilter; label: string; count: number }> = [
        { value: "all", label: copy.sourcesAll, count: DIRECTORY_DATA.totalCount },
        { value: "extensions", label: landing.sourceExtensions, count: PLATFORM_COUNTS.extensions },
        { value: "github", label: "GitHub", count: PLATFORM_COUNTS.github },
        { value: "open-source", label: copy.openSource, count: PLATFORM_COUNTS["open-source"] },
        { value: "superhive", label: "Superhive", count: PLATFORM_COUNTS.superhive },
        { value: "gumroad", label: "Gumroad", count: PLATFORM_COUNTS.gumroad },
    ];

    const licenseOptions: Array<{ value: LicenseFilter; label: string; count: number }> = [
        { value: "all", label: copy.all, count: DIRECTORY_DATA.totalCount },
        { value: "gpl", label: "GPL", count: LICENSE_COUNTS.gpl },
        { value: "mit", label: "MIT", count: LICENSE_COUNTS.mit },
        { value: "zero", label: "CC0", count: LICENSE_COUNTS.zero },
        { value: "cc", label: "CC / CC-BY", count: LICENSE_COUNTS.cc },
    ];

    return (
        <div className="space-y-5">
            {showSections && (
                <>
                    <section aria-label="Primary sections">
                        <GroupHeading>{landing.discoveryTitle}</GroupHeading>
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
                    </section>
                    <div className="filter-divider" />
                </>
            )}

            <section aria-label={landing.categoriesTitle}>
                <GroupHeading>
                    {activeSection === "all" ? landing.topCategoriesTitle : landing.categoriesTitle}
                </GroupHeading>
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
            </section>

            <div className="filter-divider" />

            <section aria-label={landing.pricingTitle}>
                <GroupHeading>{landing.pricingTitle}</GroupHeading>
                <div className="space-y-0.5" role="radiogroup" aria-label={landing.pricingTitle}>
                    {priceOptions.map((option) => (
                        <FilterOption
                            key={option.value}
                            control="radio"
                            active={option.value !== "all" && activePrice === option.value}
                            checked={activePrice === option.value}
                            label={option.label}
                            count={option.count}
                            onClick={() => onUpdate({ price: option.value })}
                        />
                    ))}
                </div>
                <div className="mt-1 space-y-0.5">
                    <FilterOption
                        active={activeRecent}
                        label={landing.newArrivals}
                        count={DIRECTORY_DATA.newCount}
                        onClick={() => onUpdate({ recent: !activeRecent })}
                    />
                </div>
            </section>

            <div className="filter-divider" />

            <section aria-label={landing.sourcesTitle}>
                <GroupHeading>{landing.sourcesTitle}</GroupHeading>
                <div className="space-y-0.5" role="radiogroup" aria-label={landing.sourcesTitle}>
                    {sourceOptions.map((option) => (
                        <FilterOption
                            key={option.value}
                            control="radio"
                            active={option.value !== "all" && activePlatform === option.value}
                            checked={activePlatform === option.value}
                            label={option.label}
                            count={option.count}
                            onClick={() => onUpdate({ platform: option.value })}
                        />
                    ))}
                </div>
            </section>

            <div className="filter-divider" />

            <section aria-label={landing.licensesTitle}>
                <GroupHeading>{landing.licensesTitle}</GroupHeading>
                <div className="space-y-0.5" role="radiogroup" aria-label={landing.licensesTitle}>
                    {licenseOptions.map((option) => (
                        <FilterOption
                            key={option.value}
                            control="radio"
                            active={option.value !== "all" && activeLicense === option.value}
                            checked={activeLicense === option.value}
                            label={option.label}
                            count={option.count}
                            onClick={() => onUpdate({ license: option.value })}
                        />
                    ))}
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

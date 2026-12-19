import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
    Bookmark,
    ChartNoAxesColumn,
    Dices,
    LayoutGrid,
    List,
    RotateCcw,
    Search,
    SlidersHorizontal,
    X,
} from "lucide-react";
import {
    DIRECTORY_DATA,
    getCategoryTitle,
    getSectionTitle,
    getSubgroupTitle,
    REPO_STARS,
    type DirectoryItem,
    type DirectorySectionId,
    type DirectorySortId,
    type Locale,
} from "@/lib/catalog";
import {
    getCachedLocaleBundle,
    getCopy,
    isSupportedLocale,
    loadLocaleBundle,
    LOCALE_META,
    resolveLocale,
    SUPPORTED_LOCALES,
} from "@/lib/i18n";
import { buildDirectorySeo, filterDirectoryItems } from "@/lib/seo";
import { DirectoryCard } from "@/components/directory-card";
import { CollectionCard, type CollectionId } from "@/components/collection-card";
import { DirectoryLoading } from "@/components/directory-loading";
import { SuzanneShrug } from "@/components/suzanne-shrug";
import {
    FilterSidebar,
    MobileFilterSheet,
    type FilterPatch,
    type InstallFilter,
    type EngineFilter,
    type AgentFilter,
    type BlenderFilter,
    INSTALL_FILTERS,
    ENGINE_FILTERS,
    AGENT_FILTERS,
    BLENDER_FILTERS,
    matchesEnrichmentFilters,
} from "@/components/filter-panel";
import { Hero, type HeroHandle } from "@/components/hero";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import {
    getLandingCopy,
    getPersonaCopy,
    PERSONA_IDS,
    type PersonaId,
} from "@/lib/landing-copy";
import { cn } from "@/lib/utils";

const ItemDetailDialog = React.lazy(() =>
    import("@/components/item-detail-dialog").then((m) => ({
        default: m.ItemDetailDialog,
    }))
);
const StackDialog = React.lazy(() =>
    import("@/components/stack-dialog").then((m) => ({
        default: m.StackDialog,
    }))
);
const McpDialog = React.lazy(() =>
    import("@/components/mcp-dialog").then((m) => ({
        default: m.McpDialog,
    }))
);

function scrollPastHeroToSearch() {
    if (typeof window === "undefined") return;
    const hero = document.querySelector(".hero-v3") as HTMLElement | null;
    const header = document.querySelector(".site-header") as HTMLElement | null;
    if (!hero) return;
    // Park the sticky search dock directly under the masthead so the hero
    // stays out of view while results are being searched.
    const target = Math.max(
        0,
        hero.offsetTop + hero.offsetHeight - (header?.offsetHeight ?? 0)
    );
    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({
        top: target,
        behavior: reduceMotion ? "auto" : "smooth",
    });
}

const INITIAL_VISIBLE_COUNT = 36;
const VISIBLE_INCREMENT = 36;

export interface DirectorySearchParams {
    section?: "all" | DirectorySectionId;
    category?: string;
    subgroup?: string;
    q?: string;
    price?: "all" | "free" | "paid";
    platform?:
        | "all"
        | "extensions"
        | "github"
        | "open-source"
        | "superhive"
        | "gumroad";
    license?: "all" | "gpl" | "mit" | "zero" | "cc";
    recent?: boolean;
    install?: InstallFilter;
    engine?: EngineFilter;
    agent?: AgentFilter;
    blender?: BlenderFilter;
    sort?: DirectorySortId;
    persona?: PersonaId;
    collection?: CollectionId;
    lang?: Locale;
}

export const Route = createFileRoute("/")({
    validateSearch: (
        search: Record<string, unknown>
    ): DirectorySearchParams => {
        const section =
            search.section === "add-ons" ||
            search.section === "ai-mcp" ||
            search.section === "resources" ||
            search.section === "standalone" ||
            search.section === "tutorials" ||
            search.section === "social"
                ? search.section
                : undefined;
        const category =
            typeof search.category === "string" && search.category
                ? search.category
                : undefined;
        const subgroup =
            typeof search.subgroup === "string" && search.subgroup
                ? search.subgroup
                : undefined;
        const q =
            typeof search.q === "string" && search.q.trim()
                ? search.q.trim()
                : undefined;
        const price =
            search.price === "free" || search.price === "paid"
                ? search.price
                : undefined;
        const platform =
            search.platform === "extensions" ||
            search.platform === "github" ||
            search.platform === "open-source" ||
            search.platform === "superhive" ||
            search.platform === "gumroad"
                ? search.platform
                : undefined;
        const license =
            search.license === "gpl" ||
            search.license === "mit" ||
            search.license === "zero" ||
            search.license === "cc"
                ? search.license
                : undefined;
        const pick = <T extends string>(value: unknown, allowed: T[]) =>
            typeof value === "string" && (allowed as string[]).includes(value)
                ? (value as T)
                : undefined;
        const install = pick(search.install, INSTALL_FILTERS);
        const engine = pick(search.engine, ENGINE_FILTERS);
        const agent = pick(search.agent, AGENT_FILTERS);
        const blender = pick(
            typeof search.blender === "number" ? search.blender.toFixed(1) : search.blender,
            BLENDER_FILTERS
        );
        const recent =
            search.recent === true ||
            search.recent === "1" ||
            search.recent === "true"
                ? true
                : undefined;
        const sort =
            search.sort === "curated" ||
            search.sort === "added" ||
            search.sort === "stars" ||
            search.sort === "updated" ||
            search.sort === "name" ||
            search.sort === "free" ||
            search.sort === "extensions" ||
            search.sort === "trending" ||
            search.sort === "gems"
                ? search.sort
                : undefined;
        const persona =
            typeof search.persona === "string" &&
            (PERSONA_IDS as string[]).includes(search.persona)
                ? (search.persona as PersonaId)
                : undefined;
        const collection =
            search.collection === "open-source" ||
            search.collection === "ai-mcp" ||
            search.collection === "modelling" ||
            search.collection === "learn"
                ? search.collection
                : undefined;
        const lang =
            isSupportedLocale(search.lang) && search.lang !== "en"
                ? search.lang
                : undefined;

        return {
            section,
            category,
            subgroup,
            q,
            price,
            platform,
            license,
            recent,
            install,
            engine,
            agent,
            blender,
            sort,
            persona,
            collection,
            lang,
        };
    },
    loaderDeps: ({ search }) => ({ lang: search.lang }),
    loader: async ({ deps }) => {
        const localeBundle = await loadLocaleBundle(resolveLocale(deps.lang));
        return { localeBundle };
    },
    head: ({ match, loaderData }) => {
        const lang = resolveLocale(match.search.lang);
        const bundle = loaderData?.localeBundle ?? getCachedLocaleBundle(lang);
        const seo = buildDirectorySeo(match.search, bundle);
        return {
            meta: [
                { title: seo.title },
                { name: "description", content: seo.description },
                { name: "robots", content: seo.robotsContent },
                { property: "og:title", content: seo.title },
                { property: "og:description", content: seo.description },
                { property: "og:url", content: seo.canonicalUrl },
                { property: "og:locale", content: seo.ogLocale },
                { name: "twitter:title", content: seo.title },
                { name: "twitter:description", content: seo.description },
                { "script:ld+json": seo.jsonLd },
            ],
            links: [
                { rel: "canonical", href: seo.canonicalUrl },
                ...seo.alternateUrls.map((alt) => ({
                    rel: "alternate",
                    hrefLang: alt.hrefLang,
                    href: alt.href,
                })),
                {
                    rel: "alternate",
                    hrefLang: "x-default",
                    href: seo.defaultAlternateUrl,
                },
            ],
        };
    },
    component: DirectoryPage,
    pendingComponent: DirectoryLoading,
    pendingMs: 0,
});

function DirectoryPage() {
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    const { localeBundle } = Route.useLoaderData();

    const activeSection = search.section ?? "all";
    const activeCategory = search.category ?? "all";
    const activeSubgroup = search.subgroup ?? "all";
    const activePrice = search.price ?? "all";
    const activePlatform = search.platform ?? "all";
    const activeLicense = search.license ?? "all";
    const activeRecent = Boolean(search.recent);
    const activeInstall: InstallFilter = search.install ?? "all";
    const activeEngine: EngineFilter = search.engine ?? "all";
    const activeAgent: AgentFilter = search.agent ?? "all";
    const activeBlender: BlenderFilter = search.blender ?? "all";
    const enrichmentFilters = React.useMemo(
        () => ({
            install: activeInstall,
            engine: activeEngine,
            agent: activeAgent,
            blender: activeBlender,
        }),
        [activeInstall, activeEngine, activeAgent, activeBlender]
    );
    const hasEnrichmentFilter =
        activeInstall !== "all" ||
        activeEngine !== "all" ||
        activeAgent !== "all" ||
        activeBlender !== "all";
    const activeSort: DirectorySortId = search.sort ?? "added";
    const activePersona: PersonaId | undefined = search.persona;
    const activeCollection: CollectionId | undefined = search.collection;
    const lang: Locale = resolveLocale(search.lang);
    const copy = getCopy(lang);
    const query = search.q ?? "";

    const [searchInput, setSearchInput] = React.useState(query);
    const deferredSearchInput = React.useDeferredValue(searchInput);
    const [visibleCount, setVisibleCount] = React.useState(
        INITIAL_VISIBLE_COUNT
    );
    const [detailItem, setDetailItem] = React.useState<DirectoryItem | null>(
        null
    );
    const [stackMounted, setStackMounted] = React.useState(false);
    const [mcpMounted, setMcpMounted] = React.useState(false);
    const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);
    const [showFilterRail, setShowFilterRail] = React.useState(true);
    const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");
    const [masonryColumnCount, setMasonryColumnCount] = React.useState(3);
    const [rollPending, setRollPending] = React.useState(false);

    React.useEffect(() => {
        const wide = window.matchMedia("(min-width: 1024px)");
        const medium = window.matchMedia("(min-width: 640px)");
        const syncColumns = () =>
            setMasonryColumnCount(wide.matches ? 3 : medium.matches ? 2 : 1);
        syncColumns();
        wide.addEventListener("change", syncColumns);
        medium.addEventListener("change", syncColumns);
        return () => {
            wide.removeEventListener("change", syncColumns);
            medium.removeEventListener("change", syncColumns);
        };
    }, []);

    const heroRef = React.useRef<HeroHandle | null>(null);
    const searchInputRef = React.useRef<HTMLInputElement | null>(null);
    const searchDebounceRef = React.useRef<ReturnType<
        typeof setTimeout
    > | null>(null);
    const stackDialogRef = React.useRef<HTMLDialogElement | null>(null);
    const mcpDialogRef = React.useRef<HTMLDialogElement | null>(null);
    const detailDialogRef = React.useRef<HTMLDialogElement | null>(null);
    const loadMoreSentinelRef = React.useRef<HTMLDivElement | null>(null);

    React.useEffect(() => {
        setSearchInput(query);
    }, [query]);

    React.useEffect(() => {
        return () => {
            if (searchDebounceRef.current) {
                clearTimeout(searchDebounceRef.current);
            }
        };
    }, []);

    // Keep the active world chip visible when a section is opened from a shared link.
    React.useEffect(() => {
        const scroller = document.querySelector<HTMLElement>(
            "main nav .no-scrollbar"
        );
        const active = scroller?.querySelector<HTMLElement>(
            'a[data-active="true"]'
        );
        if (!scroller || !active) return;
        const scrollerRect = scroller.getBoundingClientRect();
        const activeRect = active.getBoundingClientRect();
        if (
            activeRect.left < scrollerRect.left + 4 ||
            activeRect.right > scrollerRect.right - 4
        ) {
            const target =
                scroller.scrollLeft +
                (activeRect.left - scrollerRect.left) -
                (scrollerRect.width - activeRect.width) / 2;
            scroller.scrollTo({ left: Math.max(0, target), behavior: "auto" });
        }
    }, [activeSection]);

    // Saved / bookmarked items in localStorage (migrates legacy `L123-slug` IDs)
    const [starredIds, setStarredIds] = React.useState<string[]>([]);

    React.useEffect(() => {
        try {
            const raw = localStorage.getItem("awesome-blender-stack");
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    const validIds = new Set(
                        DIRECTORY_DATA.items.map((i) => i.id)
                    );
                    const normalized = Array.from(
                        new Set(
                            parsed
                                .filter(
                                    (x): x is string => typeof x === "string"
                                )
                                .map((id) =>
                                    validIds.has(id)
                                        ? id
                                        : id.replace(/^L\d+-/, "")
                                )
                                .filter((id) => validIds.has(id))
                        )
                    );
                    setStarredIds(normalized);
                }
            }
        } catch {}
    }, []);

    const toggleStar = React.useCallback((id: string) => {
        setStarredIds((prev) => {
            const next = prev.includes(id)
                ? prev.filter((x) => x !== id)
                : [...prev, id];
            try {
                localStorage.setItem(
                    "awesome-blender-stack",
                    JSON.stringify(next)
                );
            } catch {}
            return next;
        });
    }, []);

    const clearStars = React.useCallback(() => {
        setStarredIds([]);
        try {
            localStorage.removeItem("awesome-blender-stack");
        } catch {}
    }, []);

    const starredSet = React.useMemo(() => new Set(starredIds), [starredIds]);
    const starredItems = React.useMemo(
        () => DIRECTORY_DATA.items.filter((i) => starredSet.has(i.id)),
        [starredSet]
    );

    const openDetailModalIfReady = React.useCallback(() => {
        requestAnimationFrame(() => {
            if (detailDialogRef.current && !detailDialogRef.current.open) {
                detailDialogRef.current.showModal();
                detailDialogRef.current.focus();
            }
        });
    }, []);

    React.useEffect(() => {
        if (detailItem) {
            openDetailModalIfReady();
        }
    }, [detailItem, openDetailModalIfReady]);

    const handleOpenStack = React.useCallback(() => {
        setStackMounted(true);
        requestAnimationFrame(() => {
            if (stackDialogRef.current && !stackDialogRef.current.open) {
                stackDialogRef.current.showModal();
            }
        });
    }, []);

    React.useEffect(() => {
        if (
            stackMounted &&
            stackDialogRef.current &&
            !stackDialogRef.current.open
        ) {
            stackDialogRef.current.showModal();
        }
    }, [stackMounted]);

    const handleOpenMcp = React.useCallback(() => {
        setMcpMounted(true);
        requestAnimationFrame(() => {
            if (mcpDialogRef.current && !mcpDialogRef.current.open) {
                mcpDialogRef.current.showModal();
            }
        });
    }, []);

    React.useEffect(() => {
        if (mcpMounted && mcpDialogRef.current && !mcpDialogRef.current.open) {
            mcpDialogRef.current.showModal();
        }
    }, [mcpMounted]);

    const handleOpenDetail = React.useCallback(
        (item: DirectoryItem) => {
            setDetailItem(item);
            if (typeof window !== "undefined") {
                window.history.replaceState(
                    null,
                    "",
                    `${window.location.pathname}${window.location.search}#${item.slug}`
                );
            }
            openDetailModalIfReady();
        },
        [openDetailModalIfReady]
    );

    const handleCloseDetail = React.useCallback(() => {
        setDetailItem(null);
        if (typeof window !== "undefined" && window.location.hash) {
            // Clear the share hash through the router so it does not treat
            // the raw history update as navigation and reset scroll to top.
            navigate({
                search: (prev) => prev,
                hash: "",
                replace: true,
                resetScroll: false,
            });
        }
    }, [navigate]);

    React.useEffect(() => {
        const syncFromHash = () => {
            const rawHash = decodeURIComponent(
                window.location.hash.replace(/^#/, "")
            )
                .trim()
                .toLowerCase();
            if (!rawHash) {
                if (detailDialogRef.current?.open) {
                    detailDialogRef.current.close();
                }
                return;
            }
            const matched = DIRECTORY_DATA.items.find(
                (i) =>
                    i.slug.toLowerCase() === rawHash ||
                    i.id.toLowerCase() === rawHash
            );
            if (matched) {
                setDetailItem(matched);
                openDetailModalIfReady();
            }
        };

        syncFromHash();
        window.addEventListener("hashchange", syncFromHash);
        return () => window.removeEventListener("hashchange", syncFromHash);
    }, [openDetailModalIfReady]);

    React.useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (
                e.key === "/" &&
                document.activeElement !== searchInputRef.current &&
                !e.metaKey &&
                !e.ctrlKey
            ) {
                e.preventDefault();
                searchInputRef.current?.focus();
                searchInputRef.current?.select();
                scrollPastHeroToSearch();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    const updateSearch = React.useCallback(
        (patch: Partial<DirectorySearchParams>) => {
            navigate({
                search: (prev) => {
                    const merged = { ...prev, ...patch };
                    const scopeChanged = [
                        "section",
                        "category",
                        "subgroup",
                        "price",
                        "platform",
                        "license",
                        "recent",
                        "install",
                        "engine",
                        "agent",
                        "blender",
                        "sort",
                    ].some((key) => Object.prototype.hasOwnProperty.call(patch, key));
                    const next = {
                        ...merged,
                        collection:
                            scopeChanged &&
                            !Object.prototype.hasOwnProperty.call(patch, "collection")
                                ? undefined
                                : merged.collection,
                    };
                    return {
                        section:
                            next.section && next.section !== "all"
                                ? next.section
                                : undefined,
                        category:
                            next.category && next.category !== "all"
                                ? next.category
                                : undefined,
                        subgroup:
                            next.subgroup && next.subgroup !== "all"
                                ? next.subgroup
                                : undefined,
                        q: next.q && next.q.trim() ? next.q.trim() : undefined,
                        price:
                            next.price && next.price !== "all"
                                ? next.price
                                : undefined,
                        platform:
                            next.platform && next.platform !== "all"
                                ? next.platform
                                : undefined,
                        license:
                            next.license && next.license !== "all"
                                ? next.license
                                : undefined,
                        recent: next.recent ? true : undefined,
                        install:
                            next.install && next.install !== "all" ? next.install : undefined,
                        engine:
                            next.engine && next.engine !== "all" ? next.engine : undefined,
                        agent: next.agent && next.agent !== "all" ? next.agent : undefined,
                        blender:
                            next.blender && next.blender !== "all" ? next.blender : undefined,
                        sort:
                            next.sort && next.sort !== "added"
                                ? next.sort
                                : undefined,
                        persona:
                            next.persona && PERSONA_IDS.includes(next.persona)
                                ? next.persona
                                : undefined,
                        collection:
                            next.collection === "open-source" ||
                            next.collection === "ai-mcp" ||
                            next.collection === "modelling" ||
                            next.collection === "learn"
                                ? next.collection
                                : undefined,
                        lang:
                            isSupportedLocale(next.lang) && next.lang !== "en"
                                ? next.lang
                                : undefined,
                    };
                },
                replace: true,
                resetScroll: false,
                hash: "",
            });
        },
        [navigate]
    );

    const handleDetailBreadcrumb = React.useCallback(
        (
            targetItem: DirectoryItem,
            target: "section" | "category"
        ) => {
            setDetailItem(null);
            updateSearch({
                section: targetItem.sectionId,
                category:
                    target === "category"
                        ? targetItem.categorySlug
                        : undefined,
                subgroup: undefined,
                persona: undefined,
                collection: undefined,
            });
        },
        [updateSearch]
    );

    const handleSelectCardCategory = React.useCallback(
        (
            secId: DirectoryItem["sectionId"],
            catSlug: string,
            subId?: string | null
        ) => {
            updateSearch({
                section: secId,
                category: catSlug,
                subgroup: subId ?? undefined,
            });
        },
        [updateSearch]
    );

    const visibleCategories = React.useMemo(() => {
        if (activeSection === "all") return DIRECTORY_DATA.categories;
        return DIRECTORY_DATA.categories.filter(
            (c) => c.sectionId === activeSection
        );
    }, [activeSection]);

    const selectedCategoryObj = React.useMemo(() => {
        if (activeCategory === "all") return null;
        return (
            visibleCategories.find((c) => c.slug === activeCategory) ??
            DIRECTORY_DATA.categories.find((c) => c.slug === activeCategory) ??
            null
        );
    }, [activeCategory, visibleCategories]);

    const filteredItems = React.useMemo(() => {
        const base = filterDirectoryItems(
            {
                section: activeSection,
                category: activeCategory,
                subgroup: activeSubgroup,
                price: activePrice,
                platform: activePlatform,
                license: activeLicense,
                recent: activeRecent,
                sort: activeSort,
                q: deferredSearchInput,
                lang,
            },
            deferredSearchInput,
            localeBundle
        ).filter(
            (item) => !hasEnrichmentFilter || matchesEnrichmentFilters(item, enrichmentFilters)
        );
        if (!activePersona) return base;
        const personaQuery: Partial<DirectorySearchParams> =
            activePersona === "modelers"
                ? { section: "add-ons", category: "modeling" }
                : activePersona === "animators"
                  ? { section: "add-ons", category: "animation" }
                  : activePersona === "gamedevs"
                    ? { section: "add-ons", category: "gamedev" }
                    : { section: "ai-mcp" };
        const allowed = new Set(
            filterDirectoryItems(
                { ...personaQuery, sort: "stars" },
                deferredSearchInput,
                localeBundle
            ).map((item) => item.id)
        );
        return base.filter((item) => allowed.has(item.id));
    }, [
        activeSection,
        activeCategory,
        activeSubgroup,
        activePrice,
        activePlatform,
        activeLicense,
        activeRecent,
        activeSort,
        activePersona,
        deferredSearchInput,
        lang,
        localeBundle,
        hasEnrichmentFilter,
        enrichmentFilters,
    ]);

    React.useEffect(() => {
        setVisibleCount(INITIAL_VISIBLE_COUNT);
    }, [
        activeSection,
        activeCategory,
        activeSubgroup,
        activePrice,
        activePlatform,
        activeLicense,
        activeRecent,
        activeSort,
        activePersona,
        activeCollection,
        deferredSearchInput,
        enrichmentFilters,
    ]);

    const visibleItems = React.useMemo(
        () => filteredItems.slice(0, visibleCount),
        [filteredItems, visibleCount]
    );
    const hasMoreItems = visibleCount < filteredItems.length;

    // JS masonry distributes sorted items in order to the shortest column.
    // The first N items always occupy the first visual row left-to-right.
    const masonryColumns = React.useMemo(() => {
        if (masonryColumnCount <= 1) return [visibleItems];
        const columnLength = Math.min(
            masonryColumnCount,
            Math.max(1, visibleItems.length)
        );
        const columns: DirectoryItem[][] = Array.from(
            { length: columnLength },
            () => []
        );
        const heights = new Array<number>(columnLength).fill(0);
        for (const item of visibleItems) {
            let target = 0;
            for (let index = 1; index < columnLength; index += 1) {
                if (heights[index] < heights[target] - 0.5) target = index;
            }
            columns[target].push(item);
            heights[target] += item.previewImageUrl ? 354 : 204;
        }
        return columns;
    }, [visibleItems, masonryColumnCount]);
    const cardColumns = viewMode === "list" ? [visibleItems] : masonryColumns;

    React.useEffect(() => {
        const sentinel = loadMoreSentinelRef.current;
        if (!sentinel || !hasMoreItems) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setVisibleCount((prev) =>
                        Math.min(prev + VISIBLE_INCREMENT, filteredItems.length)
                    );
                }
            },
            { rootMargin: "450px 0px" }
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMoreItems, filteredItems.length]);

    const detailIndex = React.useMemo(() => {
        if (!detailItem) return -1;
        return filteredItems.findIndex((i) => i.id === detailItem.id);
    }, [detailItem, filteredItems]);

    const handlePrevDetail = React.useCallback(() => {
        if (detailIndex > 0) {
            handleOpenDetail(filteredItems[detailIndex - 1]);
        }
    }, [detailIndex, filteredItems, handleOpenDetail]);

    const handleNextDetail = React.useCallback(() => {
        if (detailIndex >= 0 && detailIndex < filteredItems.length - 1) {
            handleOpenDetail(filteredItems[detailIndex + 1]);
        }
    }, [detailIndex, filteredItems, handleOpenDetail]);

    const seo = React.useMemo(
        () =>
            buildDirectorySeo(
                {
                    section: activeSection,
                    category: activeCategory,
                    subgroup: activeSubgroup,
                    price: activePrice,
                    platform: activePlatform,
                    license: activeLicense,
                    recent: activeRecent,
                    sort: activeSort,
                    q: deferredSearchInput,
                    lang,
                },
                localeBundle
            ),
        [
            activeSection,
            activeCategory,
            activeSubgroup,
            activePrice,
            activePlatform,
            activeLicense,
            activeRecent,
            activeSort,
            deferredSearchInput,
            lang,
            localeBundle,
        ]
    );

    const hasRefinements =
        activeCategory !== "all" ||
        activeSubgroup !== "all" ||
        activePrice !== "all" ||
        activePlatform !== "all" ||
        activeLicense !== "all" ||
        activeRecent ||
        hasEnrichmentFilter;

    const hasAnyNonDefault =
        activeSection !== "all" ||
        hasRefinements ||
        activeSort !== "added" ||
        Boolean(activePersona) ||
        Boolean(activeCollection) ||
        Boolean(searchInput.trim());

    const handleResetFilters = React.useCallback(() => {
        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }
        setSearchInput("");
        updateSearch({
            section: undefined,
            category: undefined,
            subgroup: undefined,
            q: undefined,
            price: undefined,
            platform: undefined,
            license: undefined,
            recent: undefined,
            install: undefined,
            engine: undefined,
            agent: undefined,
            blender: undefined,
            sort: undefined,
            persona: undefined,
            collection: undefined,
        });
    }, [updateSearch]);

    const landing = getLandingCopy(lang);
    const activeRefinementCount = [
        activeCategory !== "all",
        activeSubgroup !== "all",
        activePrice !== "all",
        activePlatform !== "all",
        activeLicense !== "all",
        activeRecent,
        activeInstall !== "all",
        activeEngine !== "all",
        activeAgent !== "all",
        activeBlender !== "all",
    ].filter(Boolean).length;

    const hasBrowseScope =
        Boolean(query) ||
        activeSection !== "all" ||
        Boolean(selectedCategoryObj) ||
        activeSubgroup !== "all";

    const handleHeroSearchChange = React.useCallback(
        (value: string) => {
            setSearchInput(value);
            if (searchDebounceRef.current) {
                clearTimeout(searchDebounceRef.current);
            }
            searchDebounceRef.current = setTimeout(() => {
                updateSearch({ q: value.trim() || undefined });
            }, 200);
        },
        [updateSearch]
    );

    const handleHeroClearSearch = React.useCallback(() => {
        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }
        setSearchInput("");
        updateSearch({ q: undefined });
        searchInputRef.current?.focus();
    }, [updateSearch]);

    const handleHeroSearchSubmit = React.useCallback(() => {
        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }
        updateSearch({ q: searchInput.trim() || undefined });
        requestAnimationFrame(() => {
            const reduceMotion = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches;
            document.getElementById("directory")?.scrollIntoView({
                behavior: reduceMotion ? "auto" : "smooth",
                block: "start",
            });
        });
    }, [searchInput, updateSearch]);

    const platformChipLabel: Record<string, string> = {
        extensions: landing.sourceExtensions,
        github: "GitHub",
        "open-source": copy.openSource,
        superhive: "Superhive",
        gumroad: "Gumroad",
    };

    const licenseChipLabel: Record<string, string> = {
        gpl: "GPL",
        mit: "MIT",
        zero: "CC0",
        cc: "CC / CC-BY",
    };

    const discoveryLenses: Array<{ id: DirectorySortId; label: string }> = [
        { id: "added", label: landing.lensJustAdded },
        { id: "trending", label: landing.lensTrending },
        { id: "updated", label: landing.lensRecentlyUpdated },
        {
            id: "stars",
            label: copy.sortStars.replace(/^[^:：]+[:：]\s*/, ""),
        },
        { id: "gems", label: landing.lensHiddenGems },
    ];

    const curatedCollections: Array<{
        id: CollectionId;
        index: string;
        label: string;
        count: number;
        search: Partial<DirectorySearchParams>;
    }> = [
        {
            id: "open-source",
            index: "01",
            label: landing.collectionOpenSource,
            count: filterDirectoryItems({ platform: "open-source" }).length,
            search: { platform: "open-source" },
        },
        {
            id: "ai-mcp",
            index: "02",
            label: landing.collectionAi,
            count: filterDirectoryItems({ section: "ai-mcp" }).length,
            search: { section: "ai-mcp" },
        },
        {
            id: "modelling",
            index: "03",
            label: landing.collectionModelling,
            count: filterDirectoryItems({
                section: "add-ons",
                category: "modeling",
            }).length,
            search: { section: "add-ons", category: "modeling" },
        },
        {
            id: "learn",
            index: "04",
            label: landing.collectionLearn,
            count: filterDirectoryItems({
                section: "tutorials",
                category: "beginning",
            }).length,
            search: { section: "tutorials", category: "beginning" },
        },
    ];

    const langParam = lang !== "en" ? lang : undefined;
    const activeCollectionObj =
        curatedCollections.find((collection) => collection.id === activeCollection) ?? null;
    const activePersonaObj = activePersona
        ? getPersonaCopy(lang).find((persona) => persona.id === activePersona) ?? null
        : null;
    const activeSectionObj = DIRECTORY_DATA.sections.find(
        (section) => section.id === activeSection
    );
    const resultContext = activePersonaObj
        ? activePersonaObj.label
        : activeCollectionObj
          ? activeCollectionObj.label
          : selectedCategoryObj
            ? `${activeSectionObj ? getSectionTitle(activeSectionObj, localeBundle) + " / " : ""}${getCategoryTitle(selectedCategoryObj, localeBundle)}`
            : activeSectionObj
              ? getSectionTitle(activeSectionObj, localeBundle)
              : deferredSearchInput.trim()
                ? `Search: “${deferredSearchInput.trim()}”`
                : landing.discoveryTitle;
    const itemUnit: Record<Locale, string> = {
        en: "items",
        zh: "项资源",
        ru: "ресурсов",
        ja: "件",
        es: "recursos",
        fr: "éléments",
        tr: "kaynak",
    };

    const clearCollection = (id: CollectionId) => {
        const patch: Partial<DirectorySearchParams> = { collection: undefined };
        if (id === "open-source") patch.platform = undefined;
        if (id === "ai-mcp") patch.section = undefined;
        if (id === "modelling" || id === "learn") {
            patch.section = undefined;
            patch.category = undefined;
            patch.subgroup = undefined;
        }
        updateSearch(patch);
    };

    const handleSelectCollection = (collection: (typeof curatedCollections)[number]) => {
        if (activeCollection === collection.id) {
            clearCollection(collection.id);
            return;
        }
        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }
        setSearchInput("");
        updateSearch({
            section: undefined,
            category: undefined,
            subgroup: undefined,
            platform: undefined,
            price: undefined,
            license: undefined,
            recent: undefined,
            sort: undefined,
            q: undefined,
            persona: undefined,
            ...collection.search,
            collection: collection.id,
        });
    };

    const cleanSortLabel = (label: string) =>
        label.replace(/^[^:：]+[:：]\s*/, "");
    const sortLabels: Record<string, string> = {
        trending: cleanSortLabel(landing.sortTrending),
        updated: cleanSortLabel(copy.sortUpdated),
        gems: cleanSortLabel(landing.sortHiddenGems),
        curated: cleanSortLabel(copy.sortCurated),
        stars: cleanSortLabel(copy.sortStars),
        extensions: cleanSortLabel(copy.sortExtensions),
        free: cleanSortLabel(copy.sortFree),
        name: cleanSortLabel(copy.sortName),
    };

    const triggerRandomResource = React.useCallback(async () => {
        if (rollPending) return;
        const pool = filteredItems.length > 0 ? filteredItems : DIRECTORY_DATA.items;
        if (pool.length === 0) return;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        setRollPending(true);
        try {
            await (heroRef.current?.rollCube() ?? Promise.resolve());
            handleOpenDetail(chosen);
        } finally {
            setRollPending(false);
        }
    }, [filteredItems, handleOpenDetail, rollPending]);

    // Blender-style keyboard map: Tab layout, N sidebar/filters, R random resource.
    React.useEffect(() => {
        const onShortcut = (event: KeyboardEvent) => {
            if (
                event.defaultPrevented ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                document.querySelector("dialog[open]")
            ) {
                return;
            }
            const target = event.target as HTMLElement | null;
            if (
                target?.closest(
                    "input, textarea, select, [contenteditable='true']"
                )
            ) {
                return;
            }
            if (event.key === "Tab" && !event.shiftKey) {
                // Shift+Tab always remains native focus navigation. When focus is
                // already on a control, Tab also moves on normally.
                if (
                    target?.closest(
                        "a, button, [role='button'], [tabindex]:not([tabindex='-1'])"
                    )
                ) {
                    return;
                }
                event.preventDefault();
                setViewMode((mode) => (mode === "grid" ? "list" : "grid"));
                // After delivering the layout shortcut, hand keyboard users
                // straight into the normal focus order at the masthead.
                window.requestAnimationFrame(() => {
                    document
                        .querySelector<HTMLElement>("[data-keyboard-start]")
                        ?.focus({ preventScroll: true });
                });
                return;
            }
            if (event.repeat) return;
            const key = event.key.toLowerCase();
            if (key === "n") {
                event.preventDefault();
                if (window.matchMedia("(min-width: 1280px)").matches) {
                    setShowFilterRail((visible) => !visible);
                } else {
                    setMobileFiltersOpen((open) => !open);
                }
                return;
            }
            if (key === "r") {
                event.preventDefault();
                void triggerRandomResource();
            }
        };
        window.addEventListener("keydown", onShortcut);
        return () => window.removeEventListener("keydown", onShortcut);
    }, [triggerRandomResource]);

    return (
        <TooltipProvider delayDuration={0}>
            <div className="app-shell flex min-h-screen w-full flex-col overflow-x-clip">
                {/* Persistent editorial masthead */}
                <header className="site-header sticky top-0 z-50 w-full">
                    <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
                        <Link
                            to="/"
                            search={{ lang: langParam }}
                            replace
                            onClick={() => {
                                if (searchDebounceRef.current) {
                                    clearTimeout(searchDebounceRef.current);
                                    searchDebounceRef.current = null;
                                }
                                setSearchInput("");
                            }}
                            aria-label="Awesome Blender Home"
                            data-keyboard-start
                            className="pressable flex shrink-0 items-center rounded-lg"
                        >
                            <img
                                src="/logo.webp"
                                alt="Awesome Blender"
                                width={254}
                                height={72}
                                fetchPriority="high"
                                decoding="async"
                                className="h-7 w-auto object-contain sm:h-8"
                            />
                        </Link>

                        <nav
                            aria-label="Directory sections"
                            className="workspace-tabs ml-3 hidden h-full items-end gap-0.5 xl:flex"
                        >
                            <Link
                                to="/"
                                search={{ lang: langParam }}
                                replace
                                resetScroll={false}
                                activeOptions={{ exact: true }}
                                aria-current={
                                    activeSection === "all" ? "page" : "false"
                                }
                                className="top-nav-link"
                            >
                                {copy.all}
                            </Link>
                            {DIRECTORY_DATA.sections.map((sec) => {
                                const isActive = activeSection === sec.id;
                                return (
                                    <Link
                                        key={sec.id}
                                        to="/"
                                        search={{
                                            section: sec.id,
                                            lang: langParam,
                                        }}
                                        replace
                                        resetScroll={false}
                                        aria-current={
                                            isActive ? "page" : "false"
                                        }
                                        className="top-nav-link"
                                    >
                                        {getSectionTitle(sec, localeBundle)}
                                    </Link>
                                );
                            })}
                        </nav>

                        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
                            <Select
                                value={lang}
                                onValueChange={(val) => {
                                    if (isSupportedLocale(val)) {
                                        updateSearch({ lang: val });
                                    }
                                }}
                            >
                                <SelectTrigger
                                    aria-label={copy.languageAria}
                                    className="h-9 gap-1.5 border-transparent bg-transparent px-2 text-xs font-semibold text-[#f3eadf] shadow-none hover:bg-white/[0.08] hover:text-[#fff8ee]"
                                >
                                    <span aria-hidden="true" className="flag-emoji text-[15px] leading-none">
                                        {LOCALE_META[lang].flag}
                                    </span>
                                    <SelectValue>
                                        {LOCALE_META[lang].shortLabel}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent align="end">
                                    {SUPPORTED_LOCALES.map((loc) => (
                                        <SelectItem key={loc} value={loc}>
                                            <span aria-hidden="true" className="flag-emoji mr-1.5">
                                                {LOCALE_META[loc].flag}
                                            </span>
                                            {LOCALE_META[loc].nativeLabel}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        id="saved-counter"
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleOpenStack}
                                        className="h-9 gap-1.5 px-2 text-[#f3eadf] hover:bg-white/[0.08] hover:text-[#fff8ee]"
                                    >
                                        <Bookmark className="size-4" />
                                        <span className="hidden text-xs font-semibold lg:inline">
                                            {copy.saved}
                                        </span>
                                        {starredIds.length > 0 && (
                                            <span className="text-xs font-bold tabular-nums text-[#ff9a62]">
                                                {starredIds.length}
                                            </span>
                                        )}
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    {copy.savedTooltip}
                                </TooltipContent>
                            </Tooltip>

                            <Link
                                to="/stats"
                                className="pressable hidden h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#cbbfb1] transition-colors hover:bg-white/[0.08] hover:text-[#f6eee3] md:inline-flex"
                            >
                                <ChartNoAxesColumn className="size-4" aria-hidden="true" />
                                Stats
                            </Link>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <a
                                        href="https://github.com/agmmnn/awesome-blender"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label="Awesome Blender on GitHub"
                                        className="pressable hidden h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#cbbfb1] transition-colors hover:bg-white/[0.08] hover:text-[#f6eee3] md:inline-flex"
                                    >
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="currentColor"
                                            className="size-4 shrink-0"
                                            aria-hidden="true"
                                        >
                                            <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                                        </svg>
                                        {REPO_STARS !== null && (
                                            <span className="tabular-nums">
                                                {REPO_STARS >= 1000
                                                    ? `${(REPO_STARS / 1000).toFixed(1).replace(/\.0$/, "")}k`
                                                    : REPO_STARS}
                                            </span>
                                        )}
                                    </a>
                                </TooltipTrigger>
                                <TooltipContent>
                                    {copy.githubTooltip(REPO_STARS)}
                                </TooltipContent>
                            </Tooltip>

                            <ThemeToggle />
                        </div>
                    </div>
                </header>

                <main className="flex w-full flex-1 flex-col">
                    {/* Compact, full-bleed editorial hero */}
                    <Hero
                        ref={heroRef}
                        landing={landing}
                        lang={lang}
                        totalCount={DIRECTORY_DATA.totalCount}
                        categoriesCount={DIRECTORY_DATA.categories.length}
                        newCount={DIRECTORY_DATA.newCount}
                        onSelectNewArrivals={() => {
                            updateSearch({ recent: true });
                            window.requestAnimationFrame(() => {
                                const reduce = window.matchMedia(
                                    "(prefers-reduced-motion: reduce)"
                                ).matches;
                                document.getElementById("directory")?.scrollIntoView({
                                    behavior: reduce ? "auto" : "smooth",
                                    block: "start",
                                });
                            });
                        }}
                        activePersona={activePersona}
                        onSelectPersona={(persona) =>
                            updateSearch({ persona })
                        }
                        onOpenMcp={handleOpenMcp}
                    />

                    {/* Live search stays docked beneath the masthead while browsing */}
                    <div className="search-dock">
                        <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2 px-4 py-2 sm:gap-3 sm:px-6 lg:px-8">
                            <form
                                role="search"
                                aria-label="Search directory"
                                className="min-w-0 flex-1"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    handleHeroSearchSubmit();
                                }}
                            >
                                <label
                                    htmlFor="site-search"
                                    className="sr-only"
                                >
                                    {copy.searchPlaceholder}
                                </label>
                                <div className="search-shell">
                                    <Search
                                        className="size-[18px] shrink-0 text-primary"
                                        aria-hidden="true"
                                    />
                                    <input
                                        id="site-search"
                                        ref={searchInputRef}
                                        type="search"
                                        value={searchInput}
                                        onChange={(event) =>
                                            handleHeroSearchChange(
                                                event.target.value
                                            )
                                        }
                                        onFocus={scrollPastHeroToSearch}
                                        placeholder={
                                            landing.heroSearchPlaceholder
                                        }
                                        className="search-input"
                                        aria-label="Search directory"
                                        autoComplete="off"
                                    />
                                    {searchInput ? (
                                        <button
                                            type="button"
                                            onClick={handleHeroClearSearch}
                                            aria-label="Clear search"
                                            className="pressable grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                                        >
                                            <X className="size-3.5" />
                                        </button>
                                    ) : (
                                        <kbd className="search-kbd hidden sm:inline-flex">
                                            /
                                        </kbd>
                                    )}
                                </div>
                            </form>

                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setMobileFiltersOpen(true)}
                                aria-haspopup="dialog"
                                aria-expanded={mobileFiltersOpen}
                                className="h-12 shrink-0 gap-1.5 rounded-xl border-border bg-card px-3.5 text-xs font-semibold shadow-none hover:bg-muted xl:hidden"
                            >
                                <SlidersHorizontal className="size-4" />
                                {landing.filtersButton}
                                {activeRefinementCount > 0 && (
                                    <span className="grid h-5 min-w-5 place-items-center rounded-md bg-primary/18 px-1 text-[10.5px] font-bold tabular-nums text-primary">
                                        {activeRefinementCount}
                                    </span>
                                )}
                            </Button>
                        </div>
                    </div>

                    {/* One continuous browse surface: discovery, filters and results */}
                    <section
                        id="directory"
                        aria-labelledby="directory-heading"
                        className="mx-auto w-full max-w-[1440px] flex-1 scroll-mt-[136px] px-4 pb-20 pt-4 sm:px-6 sm:pt-5 lg:px-8"
                    >
                        <h2 id="directory-heading" className="sr-only">
                            {hasBrowseScope
                                ? seo.heading
                                : landing.discoveryTitle}
                        </h2>

                        <div className="flex items-start gap-7 xl:gap-8">
                            {showFilterRail && (
                                <FilterSidebar
                                    categories={visibleCategories}
                                    selectedCategory={selectedCategoryObj}
                                    activeSection={activeSection}
                                    activeCategory={activeCategory}
                                    activeSubgroup={activeSubgroup}
                                    activePrice={activePrice}
                                    activePlatform={activePlatform}
                                    activeLicense={activeLicense}
                                    activeRecent={activeRecent}
                                    activeInstall={activeInstall}
                                    activeEngine={activeEngine}
                                    activeAgent={activeAgent}
                                    activeBlender={activeBlender}
                                    hasActiveFilters={false}
                                    copy={copy}
                                    landing={landing}
                                    localeBundle={localeBundle}
                                    onUpdate={
                                        updateSearch as (patch: FilterPatch) => void
                                    }
                                    onReset={handleResetFilters}
                                />
                            )}

                            <div className="min-w-0 flex-1">
                                {/* Discovery lenses — the sort control lives with results */}
                                <div className="flex items-center justify-between gap-4 border-b border-border/80">
                                    <div
                                        role="group"
                                        aria-label={landing.discoveryTitle}
                                        className="no-scrollbar flex min-w-0 flex-1 items-center gap-6 overflow-x-auto"
                                    >
                                        {discoveryLenses.map((lens) => (
                                            <button
                                                key={lens.id}
                                                type="button"
                                                aria-pressed={activeSort === lens.id}
                                                data-lens={lens.id}
                                                onClick={() =>
                                                    updateSearch({
                                                        sort:
                                                            lens.id === "added"
                                                                ? undefined
                                                                : lens.id,
                                                    })
                                                }
                                                className="discovery-tab cursor-pointer"
                                            >
                                                {lens.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Colourful curated collections always occupy the same band */}
                                <section
                                    aria-label={landing.collectionsTitle}
                                    className="collections-band"
                                >
                                    <div className="collection-cards">
                                        {curatedCollections.map((collection) => (
                                            <CollectionCard
                                                key={collection.id}
                                                id={collection.id}
                                                index={collection.index}
                                                label={collection.label}
                                                count={collection.count}
                                                active={activeCollection === collection.id}
                                                onClick={() =>
                                                    handleSelectCollection(collection)
                                                }
                                            />
                                        ))}
                                    </div>
                                </section>

                                {/* Contextual result title, sort and layout toggle */}
                                <div className="results-toolbar">
                                    <div className="min-w-0">
                                        <h3 className="results-context">
                                            <span className="truncate">{resultContext}</span>
                                            <span className="results-sep" aria-hidden="true">·</span>
                                            <span className="whitespace-nowrap font-semibold tabular-nums text-foreground">
                                                {filteredItems.length} {itemUnit[lang]}
                                            </span>
                                        </h3>
                                    </div>
                                    <div className="results-actions">
                                        <div
                                            className="view-switcher"
                                            role="group"
                                            aria-label="Results layout"
                                        >
                                            <button
                                                type="button"
                                                aria-label="Masonry cards"
                                                aria-pressed={viewMode === "grid"}
                                                title="Masonry view (Tab)"
                                                onClick={() => setViewMode("grid")}
                                                className="view-switch-btn pressable"
                                            >
                                                <LayoutGrid className="size-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label="List view"
                                                aria-pressed={viewMode === "list"}
                                                title="List view (Tab)"
                                                onClick={() => setViewMode("list")}
                                                className="view-switch-btn pressable"
                                            >
                                                <List className="size-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* One fixed-height row of removable active filters */}
                                <div className="active-filters" aria-label="Active filters">
                                    {hasAnyNonDefault && (
                                        <span className="active-filters-label">Filters</span>
                                    )}
                                    <div className="active-chips no-scrollbar" aria-live="polite">
                                        {activeCollectionObj && (
                                            <ActiveFilterChip
                                                accentCollection={activeCollectionObj.id}
                                                onClick={() => clearCollection(activeCollectionObj.id)}
                                            >
                                                {activeCollectionObj.label}
                                            </ActiveFilterChip>
                                        )}

                                        {activePersonaObj && (
                                            <ActiveFilterChip
                                                onClick={() => updateSearch({ persona: undefined })}
                                            >
                                                <span
                                                    className="chip-persona-dot"
                                                    data-persona={activePersonaObj.id}
                                                    aria-hidden="true"
                                                />
                                                {activePersonaObj.label}
                                            </ActiveFilterChip>
                                        )}

                                        {activeSectionObj &&
                                            activeCollectionObj?.search.section !== activeSectionObj.id && (
                                                <ActiveFilterChip
                                                    onClick={() =>
                                                        updateSearch({
                                                            section: undefined,
                                                            category: undefined,
                                                            subgroup: undefined,
                                                        })
                                                    }
                                                >
                                                    {getSectionTitle(activeSectionObj, localeBundle)}
                                                </ActiveFilterChip>
                                            )}

                                        {selectedCategoryObj &&
                                            !(
                                                activeCollectionObj?.search.category ===
                                                    selectedCategoryObj.slug &&
                                                activeCollectionObj?.search.section ===
                                                    activeSection
                                            ) && (
                                                <ActiveFilterChip
                                                    onClick={() =>
                                                        updateSearch({
                                                            category: undefined,
                                                            subgroup: undefined,
                                                        })
                                                    }
                                                >
                                                    {getCategoryTitle(selectedCategoryObj, localeBundle)}
                                                </ActiveFilterChip>
                                            )}

                                        {selectedCategoryObj &&
                                            activeSubgroup !== "all" &&
                                            !(
                                                activeCollectionObj?.search.category ===
                                                selectedCategoryObj.slug
                                            ) &&
                                            (() => {
                                                const sg = selectedCategoryObj.subgroups.find(
                                                    (entry) => entry.id === activeSubgroup
                                                );
                                                if (!sg) return null;
                                                return (
                                                    <ActiveFilterChip
                                                        onClick={() =>
                                                            updateSearch({ subgroup: undefined })
                                                        }
                                                    >
                                                        {getSubgroupTitle(
                                                            selectedCategoryObj.id,
                                                            sg,
                                                            localeBundle
                                                        )}
                                                    </ActiveFilterChip>
                                                );
                                            })()}

                                        {activePrice !== "all" && (
                                            <ActiveFilterChip
                                                onClick={() => updateSearch({ price: undefined })}
                                            >
                                                {activePrice === "free" ? copy.chipFree : copy.chipPaid}
                                            </ActiveFilterChip>
                                        )}

                                        {activePlatform !== "all" &&
                                            activeCollectionObj?.search.platform !== activePlatform && (
                                                <ActiveFilterChip
                                                    onClick={() => updateSearch({ platform: undefined })}
                                                >
                                                    {platformChipLabel[activePlatform] ?? activePlatform}
                                                </ActiveFilterChip>
                                            )}

                                        {activeRecent && (
                                            <ActiveFilterChip
                                                onClick={() => updateSearch({ recent: undefined })}
                                            >
                                                {landing.newArrivals}
                                            </ActiveFilterChip>
                                        )}

                                        {activeLicense !== "all" && (
                                            <ActiveFilterChip
                                                onClick={() => updateSearch({ license: undefined })}
                                            >
                                                {licenseChipLabel[activeLicense] ?? activeLicense}
                                            </ActiveFilterChip>
                                        )}

                                        {activeInstall !== "all" && (
                                            <ActiveFilterChip
                                                onClick={() => updateSearch({ install: undefined })}
                                            >
                                                {landing.installTitle}: {activeInstall}
                                            </ActiveFilterChip>
                                        )}

                                        {activeAgent !== "all" && (
                                            <ActiveFilterChip
                                                onClick={() => updateSearch({ agent: undefined })}
                                            >
                                                {landing.agentTitle}: {activeAgent.replace("_", " ")}
                                            </ActiveFilterChip>
                                        )}

                                        {activeEngine !== "all" && (
                                            <ActiveFilterChip
                                                onClick={() => updateSearch({ engine: undefined })}
                                            >
                                                {activeEngine}
                                            </ActiveFilterChip>
                                        )}

                                        {activeBlender !== "all" && (
                                            <ActiveFilterChip
                                                onClick={() => updateSearch({ blender: undefined })}
                                            >
                                                Blender {activeBlender}+
                                            </ActiveFilterChip>
                                        )}

                                        {searchInput.trim() && (
                                            <ActiveFilterChip
                                                onClick={() => {
                                                    if (searchDebounceRef.current) {
                                                        clearTimeout(searchDebounceRef.current);
                                                        searchDebounceRef.current = null;
                                                    }
                                                    setSearchInput("");
                                                    updateSearch({ q: undefined });
                                                }}
                                            >
                                                “{searchInput.trim()}”
                                            </ActiveFilterChip>
                                        )}

                                        {activeSort !== "added" && (
                                            <ActiveFilterChip
                                                onClick={() => updateSearch({ sort: undefined })}
                                            >
                                                {sortLabels[activeSort] ?? activeSort}
                                            </ActiveFilterChip>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleResetFilters}
                                        disabled={!hasAnyNonDefault}
                                        tabIndex={hasAnyNonDefault ? 0 : -1}
                                        className="active-reset pressable"
                                    >
                                        <RotateCcw className="size-3" />
                                        {copy.resetAll}
                                    </button>
                                </div>

                                {filteredItems.length > 0 ? (
                                    <>
                                        <div
                                            className="resources-masonry mt-3"
                                            data-view={viewMode}
                                        >
                                            {cardColumns.map((column, columnIndex) => (
                                                <div
                                                    className="masonry-column"
                                                    key={columnIndex}
                                                >
                                                    {column.map((item) => (
                                                        <DirectoryCard
                                                            key={item.id}
                                                            item={item}
                                                            lang={lang}
                                                            localeBundle={localeBundle}
                                                            isStarred={starredSet.has(
                                                                item.id
                                                            )}
                                                            highlightQuery={deferredSearchInput.trim()}
                                                            activeCategory={
                                                                activeCategory
                                                            }
                                                            onToggleStar={toggleStar}
                                                            onOpenDetail={
                                                                handleOpenDetail
                                                            }
                                                            onSelectCategory={
                                                                handleSelectCardCategory
                                                            }
                                                        />
                                                    ))}
                                                </div>
                                            ))}
                                        </div>

                                        {hasMoreItems && (
                                            <div
                                                ref={loadMoreSentinelRef}
                                                className="flex flex-col items-center justify-center gap-2 pt-8"
                                            >
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() =>
                                                        setVisibleCount(
                                                            (prev) =>
                                                                Math.min(
                                                                    prev +
                                                                        VISIBLE_INCREMENT,
                                                                    filteredItems.length
                                                                )
                                                        )
                                                    }
                                                >
                                                    {copy.showMore(
                                                        filteredItems.length -
                                                            visibleItems.length
                                                    )}
                                                </Button>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/35 px-6 py-16 text-center">
                                        <SuzanneShrug />
                                        <p className="mt-4 font-editorial text-[24px] font-bold tracking-[-0.015em] text-foreground">
                                            {copy.emptyTitle}
                                        </p>
                                        <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">
                                            {copy.emptySubtitle}
                                        </p>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={handleResetFilters}
                                            className="mt-5"
                                        >
                                            <RotateCcw className="size-3.5" />
                                            {copy.resetAll}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>
                </main>

                <footer className="mt-auto w-full border-t border-border/80">
                    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
                        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                            <div className="max-w-sm">
                                <Link
                                    to="/"
                                    search={{ lang: langParam }}
                                    replace
                                    aria-label="Awesome Blender Home"
                                    className="inline-flex items-baseline gap-1.5 rounded-lg"
                                >
                                    <span className="font-editorial text-[23px] font-bold tracking-[-0.025em] text-primary">
                                        awesome
                                    </span>
                                    <span className="font-editorial text-[23px] font-bold tracking-[-0.025em] text-foreground">
                                        blender
                                    </span>
                                </Link>
                                <p className="mt-2 text-[13px] leading-6 text-muted-foreground">
                                    {copy.footerTagline}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[13px] font-medium text-muted-foreground">
                                <a
                                    href="https://github.com/agmmnn/awesome-blender"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="transition-colors hover:text-foreground"
                                >
                                    GitHub
                                </a>
                                <Link
                                    to="/stats"
                                    className="transition-colors hover:text-foreground"
                                >
                                    Open stats
                                </Link>
                                <a
                                    href="https://extensions.blender.org"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="transition-colors hover:text-foreground"
                                >
                                    Blender Extensions
                                </a>
                                <a
                                    href="https://github.com/agmmnn/awesome-blender/blob/master/docs/RECENT.md"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="transition-colors hover:text-foreground"
                                >
                                    {copy.footerRecent}
                                </a>
                                <a
                                    href="/feed.xml"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="transition-colors hover:text-foreground"
                                >
                                    RSS
                                </a>
                                <a
                                    href="/llms.txt"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="transition-colors hover:text-foreground"
                                >
                                    llms.txt
                                </a>
                            </div>
                        </div>

                        <nav
                            aria-label={copy.languageAria}
                            className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/65 pt-5 text-[11.5px] text-muted-foreground"
                        >
                            {SUPPORTED_LOCALES.map((loc) => {
                                const isCurrent = loc === lang;
                                return (
                                    <Link
                                        key={loc}
                                        to="/"
                                        search={{
                                            section:
                                                activeSection !== "all"
                                                    ? activeSection
                                                    : undefined,
                                            category:
                                                activeCategory !== "all"
                                                    ? activeCategory
                                                    : undefined,
                                            lang:
                                                loc !== "en" ? loc : undefined,
                                        }}
                                        replace
                                        activeOptions={{ exact: true }}
                                        hrefLang={LOCALE_META[loc].htmlLang}
                                        aria-current={
                                            isCurrent ? "page" : "false"
                                        }
                                        className={
                                            isCurrent
                                                ? "border-b border-primary pb-0.5 font-semibold text-foreground"
                                                : "pb-0.5 font-medium transition-colors hover:text-foreground"
                                        }
                                    >
                                        {LOCALE_META[loc].nativeLabel}
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                </footer>

                <div
                    className="blender-statusbar"
                    role="region"
                    aria-label="Blender-style shortcuts"
                >
                    <div className="statusbar-inner">
                        <div className="statusbar-shortcuts">
                            <span className="statusbar-item">
                                <kbd>/</kbd>
                                <span>Search</span>
                            </span>
                            <span className="statusbar-item statusbar-optional">
                                <kbd>Tab</kbd>
                                <span>Grid / List</span>
                            </span>
                            <span className="statusbar-item">
                                <kbd>N</kbd>
                                <span>Filters</span>
                            </span>
                            <span className="statusbar-item statusbar-optional">
                                <kbd>X</kbd>
                                <span>Delete cube</span>
                            </span>
                            <span className="statusbar-item statusbar-optional">
                                <kbd>Z</kbd>
                                <span>Shading</span>
                            </span>
                            <span className="statusbar-item statusbar-wide">
                                <kbd>Esc</kbd>
                                <span>Close panel</span>
                            </span>
                            <span className="statusbar-item statusbar-wide">
                                <kbd>↑ ↓</kbd>
                                <span>Browse in drawer</span>
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => void triggerRandomResource()}
                            disabled={rollPending}
                            title="Roll the default cube and open a random resource (R)"
                            className="statusbar-random pressable"
                        >
                            <Dices className="size-3.5" aria-hidden="true" />
                            <span>{rollPending ? "Rolling cube…" : "Random resource"}</span>
                            <kbd>R</kbd>
                        </button>
                    </div>
                </div>

                {stackMounted && (
                    <React.Suspense fallback={null}>
                        <StackDialog
                            dialogRef={stackDialogRef}
                            items={starredItems}
                            lang={lang}
                            localeBundle={localeBundle}
                            onRemoveItem={toggleStar}
                            onClearAll={clearStars}
                        />
                    </React.Suspense>
                )}

                {mcpMounted && (
                    <React.Suspense fallback={null}>
                        <McpDialog
                            dialogRef={mcpDialogRef}
                            totalCount={DIRECTORY_DATA.totalCount}
                        />
                    </React.Suspense>
                )}

                {detailItem && (
                    <React.Suspense fallback={null}>
                        <ItemDetailDialog
                            dialogRef={detailDialogRef}
                            item={detailItem}
                            lang={lang}
                            localeBundle={localeBundle}
                            isStarred={starredSet.has(detailItem.id)}
                            currentIndex={
                                detailIndex >= 0 ? detailIndex : undefined
                            }
                            totalCount={
                                detailIndex >= 0
                                    ? filteredItems.length
                                    : undefined
                            }
                            onPrev={handlePrevDetail}
                            onNext={handleNextDetail}
                            onClose={handleCloseDetail}
                            onToggleStar={toggleStar}
                            onSelectBreadcrumb={handleDetailBreadcrumb}
                            onSelectCategory={handleSelectCardCategory}
                            onOpenDetail={handleOpenDetail}
                        />
                    </React.Suspense>
                )}

                <MobileFilterSheet
                    open={mobileFiltersOpen}
                    onOpenChange={setMobileFiltersOpen}
                    categories={visibleCategories}
                    selectedCategory={selectedCategoryObj}
                    activeSection={activeSection}
                    activeCategory={activeCategory}
                    activeSubgroup={activeSubgroup}
                    activePrice={activePrice}
                    activePlatform={activePlatform}
                    activeLicense={activeLicense}
                    activeRecent={activeRecent}
                    activeInstall={activeInstall}
                    activeEngine={activeEngine}
                    activeAgent={activeAgent}
                    activeBlender={activeBlender}
                    hasActiveFilters={false}
                    copy={copy}
                    landing={landing}
                    localeBundle={localeBundle}
                    onUpdate={updateSearch as (patch: FilterPatch) => void}
                    onReset={handleResetFilters}
                    resultCount={filteredItems.length}
                />
            </div>
        </TooltipProvider>
    );
}

function ActiveFilterChip({
    children,
    onClick,
    accentCollection,
}: {
    children: React.ReactNode;
    onClick: () => void;
    accentCollection?: string;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            data-collection={accentCollection}
            className="active-filter-chip pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold"
        >
            <span>{children}</span>
            <X className="size-3 text-muted-foreground" aria-hidden="true" />
        </button>
    );
}

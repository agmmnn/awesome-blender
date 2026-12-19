import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowUpDown,
  Bookmark,
  Globe,
  RotateCcw,
  Rss,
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
import { ScrollablePillBar } from "@/components/scrollable-pill-bar";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  sort?: DirectorySortId;
  lang?: Locale;
}

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): DirectorySearchParams => {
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
      search.sort === "extensions"
        ? search.sort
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
      sort,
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
  const activeSort: DirectorySortId = search.sort ?? "added";
  const lang: Locale = resolveLocale(search.lang);
  const copy = getCopy(lang);
  const query = search.q ?? "";

  const [searchInput, setSearchInput] = React.useState(query);
  const deferredSearchInput = React.useDeferredValue(searchInput);
  const [visibleCount, setVisibleCount] = React.useState(INITIAL_VISIBLE_COUNT);
  const [detailItem, setDetailItem] = React.useState<DirectoryItem | null>(
    null
  );
  const [stackMounted, setStackMounted] = React.useState(false);

  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const searchDebounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const stackDialogRef = React.useRef<HTMLDialogElement | null>(null);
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

  // Saved / bookmarked items in localStorage (migrates legacy `L123-slug` IDs)
  const [starredIds, setStarredIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem("awesome-blender-stack");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const validIds = new Set(DIRECTORY_DATA.items.map((i) => i.id));
          const normalized = Array.from(
            new Set(
              parsed
                .filter((x): x is string => typeof x === "string")
                .map((id) =>
                  validIds.has(id) ? id : id.replace(/^L\d+-/, "")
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
        localStorage.setItem("awesome-blender-stack", JSON.stringify(next));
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
    if (stackMounted && stackDialogRef.current && !stackDialogRef.current.open) {
      stackDialogRef.current.showModal();
    }
  }, [stackMounted]);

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
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`
      );
    }
  }, []);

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
          i.slug.toLowerCase() === rawHash || i.id.toLowerCase() === rawHash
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
        (e.key === "/" &&
          document.activeElement !== searchInputRef.current &&
          !e.metaKey &&
          !e.ctrlKey) ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const updateSearch = React.useCallback(
    (patch: Partial<DirectorySearchParams>) => {
      navigate({
        search: (prev) => {
          const next = { ...prev, ...patch };
          return {
            section:
              next.section && next.section !== "all" ? next.section : undefined,
            category:
              next.category && next.category !== "all"
                ? next.category
                : undefined,
            subgroup:
              next.subgroup && next.subgroup !== "all"
                ? next.subgroup
                : undefined,
            q: next.q && next.q.trim() ? next.q.trim() : undefined,
            price: next.price && next.price !== "all" ? next.price : undefined,
            platform:
              next.platform && next.platform !== "all"
                ? next.platform
                : undefined,
            license:
              next.license && next.license !== "all" ? next.license : undefined,
            recent: next.recent ? true : undefined,
            sort:
              next.sort && next.sort !== "added" ? next.sort : undefined,
            lang:
              isSupportedLocale(next.lang) && next.lang !== "en"
                ? next.lang
                : undefined,
          };
        },
        replace: true,
      });
    },
    [navigate]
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

  const filteredItems = React.useMemo(
    () =>
      filterDirectoryItems(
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
    deferredSearchInput,
  ]);

  const visibleItems = React.useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );
  const hasMoreItems = visibleCount < filteredItems.length;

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

  const hasActiveFilters =
    activeSection !== "all" ||
    activeCategory !== "all" ||
    activeSubgroup !== "all" ||
    activePrice !== "all" ||
    activePlatform !== "all" ||
    activeLicense !== "all" ||
    activeRecent ||
    activeSort !== "added" ||
    searchInput.trim() !== "";

  const handleResetFilters = () => {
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
      sort: undefined,
    });
  };

  const langParam = lang !== "en" ? lang : undefined;
  const countLabel = copy.showingCount(filteredItems.length);

  return (
    <TooltipProvider delayDuration={0}>
      <div className="min-h-screen w-full flex flex-col items-center overflow-x-clip">
        {/* Sticky Minimal Navbar */}
        <header className="sticky top-0 z-30 w-full border-b border-border bg-background/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 sm:h-18 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            {/* Brand */}
            <div className="flex items-center shrink-0">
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
                className="pressable flex items-center text-left cursor-pointer shrink-0"
              >
                <img
                  src="/logo.webp"
                  alt="Awesome Blender"
                  width={127}
                  height={36}
                  fetchPriority="high"
                  decoding="async"
                  className="h-7 sm:h-8 w-auto object-contain shrink-0 drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.28)]"
                />
              </Link>
            </div>

            {/* Primary Section Tabs (Desktop) */}
            <nav
              aria-label="Directory sections"
              className="hidden xl:flex items-center min-w-0 shrink overflow-x-auto no-scrollbar"
            >
              <div className="bg-muted text-muted-foreground inline-flex h-8 w-fit items-center justify-center rounded-lg p-0.5">
                <Link
                  to="/"
                  search={{ lang: langParam }}
                  replace
                  data-state={activeSection === "all" ? "active" : "inactive"}
                  aria-current={activeSection === "all" ? "page" : undefined}
                  className="pressable data-[state=active]:bg-background data-[state=active]:text-foreground inline-flex h-[calc(100%-1px)] items-center justify-center gap-1 rounded-md border border-transparent px-2.5 py-1 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=active]:shadow-2xs cursor-pointer"
                >
                  <span>{copy.all}</span>
                  <span className="rounded bg-foreground/10 px-1 py-0.2 text-[10px] font-semibold text-foreground/85 tabular-nums">
                    {DIRECTORY_DATA.totalCount}
                  </span>
                </Link>
                {DIRECTORY_DATA.sections.map((sec) => {
                  const isActive = activeSection === sec.id;
                  return (
                    <Link
                      key={sec.id}
                      to="/"
                      search={{ section: sec.id, lang: langParam }}
                      replace
                      data-state={isActive ? "active" : "inactive"}
                      aria-current={isActive ? "page" : undefined}
                      className="pressable data-[state=active]:bg-background data-[state=active]:text-foreground inline-flex h-[calc(100%-1px)] items-center justify-center gap-1 rounded-md border border-transparent px-2.5 py-1 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=active]:shadow-2xs cursor-pointer"
                    >
                      <span>{getSectionTitle(sec, localeBundle)}</span>
                      <span className="rounded bg-foreground/10 px-1 py-0.2 text-[10px] font-semibold text-foreground/85 tabular-nums">
                        {sec.itemCount}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </nav>

            {/* Right Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Language Switcher Dropdown */}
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
                  className="h-8 px-2.5 gap-1.5 text-xs font-medium bg-background"
                >
                  <Globe className="size-3.5 text-muted-foreground shrink-0" />
                  <SelectValue>{LOCALE_META[lang].shortLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent align="end">
                  {SUPPORTED_LOCALES.map((loc) => (
                    <SelectItem key={loc} value={loc}>
                      {LOCALE_META[loc].nativeLabel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Saved Stack Button */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleOpenStack}
                    className="gap-1.5"
                  >
                    <Bookmark className="size-3.5" />
                    <span className="hidden sm:inline xl:hidden 2xl:inline">
                      {copy.saved}
                    </span>
                    <Badge
                      variant="secondary"
                      className="px-1.5 py-0 text-[11px] font-semibold text-foreground"
                    >
                      {starredIds.length}
                    </Badge>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{copy.savedTooltip}</TooltipContent>
              </Tooltip>

              {/* RSS Feed Link */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button asChild variant="outline" size="icon">
                    <a
                      href="/feed.xml"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="RSS Feed"
                    >
                      <Rss className="size-4" />
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{copy.rssTooltip}</TooltipContent>
              </Tooltip>

              {/* GitHub Repo Link */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    asChild
                    variant="outline"
                    size={REPO_STARS !== null ? "sm" : "icon"}
                    className={REPO_STARS !== null ? "gap-1.5" : undefined}
                  >
                    <a
                      href="https://github.com/agmmnn/awesome-blender"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Awesome Blender on GitHub"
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
                        <span className="text-xs font-semibold tabular-nums">
                          {REPO_STARS >= 1000
                            ? `${(REPO_STARS / 1000).toFixed(1).replace(/\.0$/, "")}k`
                            : REPO_STARS}
                        </span>
                      )}
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {copy.githubTooltip(REPO_STARS)}
                </TooltipContent>
              </Tooltip>

              {/* Theme Toggle */}
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* Main Directory Container */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-5 min-w-0">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
              {seo.heading}
            </h1>
            <p className="text-sm text-foreground/80 max-w-3xl">
              {seo.subtitle}
            </p>
          </div>

          {/* Mobile & Tablet Section Switcher */}
          <nav aria-label="Directory sections" className="xl:hidden">
            <div className="bg-muted text-muted-foreground inline-flex h-9 w-full max-w-full items-center justify-start sm:justify-center overflow-x-auto no-scrollbar rounded-lg p-1">
              <Link
                to="/"
                search={{ lang: langParam }}
                replace
                data-state={activeSection === "all" ? "active" : "inactive"}
                aria-current={activeSection === "all" ? "page" : undefined}
                className="pressable data-[state=active]:bg-background data-[state=active]:text-foreground inline-flex h-[calc(100%-1px)] shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent px-3 py-1 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=active]:shadow-2xs cursor-pointer"
              >
                {copy.all}
              </Link>
              {DIRECTORY_DATA.sections.map((sec) => {
                const isActive = activeSection === sec.id;
                return (
                  <Link
                    key={sec.id}
                    to="/"
                    search={{ section: sec.id, lang: langParam }}
                    replace
                    data-state={isActive ? "active" : "inactive"}
                    aria-current={isActive ? "page" : undefined}
                    className="pressable data-[state=active]:bg-background data-[state=active]:text-foreground inline-flex h-[calc(100%-1px)] shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent px-3 py-1 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=active]:shadow-2xs cursor-pointer"
                  >
                    {getSectionTitle(sec, localeBundle)}
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* Search & Faceted Filters Row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-w-0">
            <div className="relative flex-1 max-w-xl min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                type="search"
                value={searchInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchInput(val);
                  if (searchDebounceRef.current) {
                    clearTimeout(searchDebounceRef.current);
                  }
                  searchDebounceRef.current = setTimeout(() => {
                    updateSearch({ q: val || undefined });
                  }, 200);
                }}
                placeholder={copy.searchPlaceholder}
                className="pl-9 pr-14"
                aria-label="Search directory"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => {
                    if (searchDebounceRef.current) {
                      clearTimeout(searchDebounceRef.current);
                      searchDebounceRef.current = null;
                    }
                    setSearchInput("");
                    updateSearch({ q: undefined });
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground/80">
                  /
                </kbd>
              )}
            </div>

            {/* Facet Selects */}
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={activePrice}
                onValueChange={(val) =>
                  updateSearch({
                    price: val as DirectorySearchParams["price"],
                  })
                }
              >
                <SelectTrigger aria-label="Filter by pricing">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{copy.pricingAll}</SelectItem>
                  <SelectItem value="free">{copy.pricingFree}</SelectItem>
                  <SelectItem value="paid">{copy.pricingPaid}</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={activePlatform}
                onValueChange={(val) =>
                  updateSearch({
                    platform: val as DirectorySearchParams["platform"],
                  })
                }
              >
                <SelectTrigger aria-label="Filter by source platform">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{copy.sourcesAll}</SelectItem>
                  <SelectItem value="extensions">
                    Blender Extensions ({DIRECTORY_DATA.extensionsCount})
                  </SelectItem>
                  <SelectItem value="github">GitHub</SelectItem>
                  <SelectItem value="open-source">
                    {copy.openSource} ({DIRECTORY_DATA.openSourceCount})
                  </SelectItem>
                  <SelectItem value="superhive">Superhive</SelectItem>
                  <SelectItem value="gumroad">Gumroad</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={activeLicense}
                onValueChange={(val) =>
                  updateSearch({
                    license: val as DirectorySearchParams["license"],
                  })
                }
              >
                <SelectTrigger aria-label="Filter by license">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{copy.licensesAll}</SelectItem>
                  <SelectItem value="gpl">GPL</SelectItem>
                  <SelectItem value="mit">MIT</SelectItem>
                  <SelectItem value="zero">CC0 (Public Domain)</SelectItem>
                  <SelectItem value="cc">CC / CC-BY</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="text-foreground/80 hover:text-foreground h-9 px-2.5"
                >
                  <RotateCcw className="size-3.5" />
                  {copy.reset}
                </Button>
              )}
            </div>
          </div>

          {/* Scrollable Category Pills Bar */}
          <div className="space-y-2 min-w-0 w-full">
            <ScrollablePillBar ariaLabel="Categories">
              <Button
                asChild
                variant={activeCategory === "all" ? "default" : "outline"}
                size="xs"
                className="rounded-full shrink-0"
              >
                <Link
                  to="/"
                  search={{
                    section:
                      activeSection !== "all" ? activeSection : undefined,
                    lang: langParam,
                  }}
                  replace
                  aria-current={activeCategory === "all" ? "page" : undefined}
                >
                  {copy.allCategories}
                </Link>
              </Button>

              {visibleCategories.map((cat) => {
                const isSelected = activeCategory === cat.slug;
                return (
                  <Button
                    key={cat.id}
                    asChild
                    variant={isSelected ? "default" : "outline"}
                    size="xs"
                    className="rounded-full shrink-0"
                  >
                    <Link
                      to="/"
                      search={
                        isSelected
                          ? {
                              section:
                                activeSection !== "all"
                                  ? activeSection
                                  : undefined,
                              lang: langParam,
                            }
                          : {
                              section: cat.sectionId,
                              category: cat.slug,
                              lang: langParam,
                            }
                      }
                      replace
                      aria-current={isSelected ? "page" : undefined}
                    >
                      <span>
                        {cat.emoji ? `${cat.emoji} ` : ""}
                        {getCategoryTitle(cat, localeBundle)}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          isSelected
                            ? "text-primary-foreground/85"
                            : "text-foreground/75"
                        }`}
                      >
                        {cat.itemCount}
                      </span>
                    </Link>
                  </Button>
                );
              })}
            </ScrollablePillBar>

            {selectedCategoryObj && selectedCategoryObj.subgroups.length > 0 && (
              <ScrollablePillBar ariaLabel="Subcategories" className="pt-0.5">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground/80 pr-1 shrink-0">
                  <SlidersHorizontal className="size-3" />
                  {selectedCategoryObj.emoji
                    ? `${selectedCategoryObj.emoji} `
                    : ""}
                  {getCategoryTitle(selectedCategoryObj, localeBundle)}:
                </span>

                <Button
                  type="button"
                  variant={activeSubgroup === "all" ? "secondary" : "ghost"}
                  size="xs"
                  onClick={() => updateSearch({ subgroup: undefined })}
                  className="h-6 px-2.5 text-xs rounded-md shrink-0"
                >
                  {copy.all}
                </Button>

                {selectedCategoryObj.subgroups.map((sg) => {
                  const isSelected = activeSubgroup === sg.id;
                  return (
                    <Button
                      key={sg.id}
                      type="button"
                      variant={isSelected ? "secondary" : "ghost"}
                      size="xs"
                      onClick={() =>
                        updateSearch({
                          subgroup: isSelected ? undefined : sg.id,
                        })
                      }
                      className="h-6 px-2.5 text-xs rounded-md shrink-0"
                    >
                      {getSubgroupTitle(
                        selectedCategoryObj.id,
                        sg,
                        localeBundle
                      )}
                    </Button>
                  );
                })}
              </ScrollablePillBar>
            )}
          </div>

          {/* Status Line with Removable Active Filter Chips & Sort Control */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground/80">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span>
                {countLabel.prefix}
                <strong className="font-semibold text-foreground">
                  {filteredItems.length}
                </strong>
                {countLabel.suffix}
              </span>

              {selectedCategoryObj && (
                <Badge
                  asChild
                  variant="secondary"
                  className="gap-1 px-2 py-0.5 text-[11px] font-medium cursor-pointer hover:bg-accent"
                >
                  <button
                    type="button"
                    onClick={() =>
                      updateSearch({
                        category: undefined,
                        subgroup: undefined,
                      })
                    }
                  >
                    <span>
                      {selectedCategoryObj.emoji
                        ? `${selectedCategoryObj.emoji} `
                        : ""}
                      {getCategoryTitle(selectedCategoryObj, localeBundle)}
                    </span>
                    <X className="size-3" />
                  </button>
                </Badge>
              )}

              {selectedCategoryObj &&
                activeSubgroup !== "all" &&
                (() => {
                  const sg = selectedCategoryObj.subgroups.find(
                    (s) => s.id === activeSubgroup
                  );
                  if (!sg) return null;
                  return (
                    <Badge
                      asChild
                      variant="secondary"
                      className="gap-1 px-2 py-0.5 text-[11px] font-medium cursor-pointer hover:bg-accent"
                    >
                      <button
                        type="button"
                        onClick={() => updateSearch({ subgroup: undefined })}
                      >
                        <span>
                          {getSubgroupTitle(
                            selectedCategoryObj.id,
                            sg,
                            localeBundle
                          )}
                        </span>
                        <X className="size-3" />
                      </button>
                    </Badge>
                  );
                })()}

              {activePrice !== "all" && (
                <Badge
                  asChild
                  variant="secondary"
                  className="gap-1 px-2 py-0.5 text-[11px] font-medium cursor-pointer hover:bg-accent"
                >
                  <button
                    type="button"
                    onClick={() => updateSearch({ price: undefined })}
                  >
                    <span>
                      {activePrice === "free" ? copy.chipFree : copy.chipPaid}
                    </span>
                    <X className="size-3" />
                  </button>
                </Badge>
              )}

              {activePlatform !== "all" && (
                <Badge
                  asChild
                  variant="secondary"
                  className="gap-1 px-2 py-0.5 text-[11px] font-medium cursor-pointer hover:bg-accent"
                >
                  <button
                    type="button"
                    onClick={() => updateSearch({ platform: undefined })}
                  >
                    <span>{activePlatform}</span>
                    <X className="size-3" />
                  </button>
                </Badge>
              )}

              {activeRecent && (
                <Badge
                  asChild
                  variant="secondary"
                  className="gap-1 px-2 py-0.5 text-[11px] font-medium cursor-pointer hover:bg-accent"
                >
                  <button
                    type="button"
                    onClick={() => updateSearch({ recent: undefined })}
                  >
                    <span>{copy.chipNew}</span>
                    <X className="size-3" />
                  </button>
                </Badge>
              )}

              {activeLicense !== "all" && (
                <Badge
                  asChild
                  variant="secondary"
                  className="gap-1 px-2 py-0.5 text-[11px] font-medium cursor-pointer hover:bg-accent"
                >
                  <button
                    type="button"
                    onClick={() => updateSearch({ license: undefined })}
                  >
                    <span>{activeLicense.toUpperCase()}</span>
                    <X className="size-3" />
                  </button>
                </Badge>
              )}

              {searchInput.trim() && (
                <Badge
                  asChild
                  variant="secondary"
                  className="gap-1 px-2 py-0.5 text-[11px] font-medium cursor-pointer hover:bg-accent"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      updateSearch({ q: undefined });
                    }}
                  >
                    <span>“{searchInput.trim()}”</span>
                    <X className="size-3" />
                  </button>
                </Badge>
              )}
            </div>

            {/* Sort Control */}
            <div className="flex items-center gap-1.5 ml-auto">
              <ArrowUpDown className="size-3.5 text-muted-foreground" />
              <Select
                value={activeSort}
                onValueChange={(val) =>
                  updateSearch({
                    sort: val as DirectorySearchParams["sort"],
                  })
                }
              >
                <SelectTrigger
                  aria-label="Sort items"
                  className="h-7 text-xs px-2.5 gap-1.5 border-border/70 bg-transparent"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="added">{copy.sortAdded}</SelectItem>
                  <SelectItem value="curated">{copy.sortCurated}</SelectItem>
                  <SelectItem value="stars">{copy.sortStars}</SelectItem>
                  <SelectItem value="updated">{copy.sortUpdated}</SelectItem>
                  <SelectItem value="extensions">
                    {copy.sortExtensions}
                  </SelectItem>
                  <SelectItem value="free">{copy.sortFree}</SelectItem>
                  <SelectItem value="name">{copy.sortName}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 3-Column Card Grid */}
          {filteredItems.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {visibleItems.map((item) => (
                  <DirectoryCard
                    key={item.id}
                    item={item}
                    lang={lang}
                    localeBundle={localeBundle}
                    isStarred={starredSet.has(item.id)}
                    activeCategory={activeCategory}
                    onToggleStar={toggleStar}
                    onOpenDetail={handleOpenDetail}
                    onSelectCategory={handleSelectCardCategory}
                  />
                ))}
              </div>

              {hasMoreItems && (
                <div
                  ref={loadMoreSentinelRef}
                  className="flex flex-col items-center justify-center gap-2 pt-2"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setVisibleCount((prev) =>
                        Math.min(prev + VISIBLE_INCREMENT, filteredItems.length)
                      )
                    }
                  >
                    {copy.showMore(filteredItems.length - visibleItems.length)}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center">
              <p className="text-sm font-medium text-foreground">
                {copy.emptyTitle}
              </p>
              <p className="mt-1 text-xs text-muted-foreground max-w-sm">
                {copy.emptySubtitle}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                className="mt-4"
              >
                <RotateCcw className="size-3.5" />
                {copy.resetAll}
              </Button>
            </div>
          )}
        </main>

        {/* Minimal Footer */}
        <footer className="w-full border-t border-border py-6 text-xs text-foreground/75">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
              <p>Awesome Blender Directory — {copy.footerTagline}</p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <a
                  href="https://github.com/agmmnn/awesome-blender"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground underline-offset-4 hover:underline"
                >
                  GitHub
                </a>
                <a
                  href="https://extensions.blender.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground underline-offset-4 hover:underline"
                >
                  Blender Extensions
                </a>
                <a
                  href="https://github.com/agmmnn/awesome-blender/blob/master/docs/RECENT.md"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground underline-offset-4 hover:underline"
                >
                  {copy.footerRecent}
                </a>
                <a
                  href="/feed.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground underline-offset-4 hover:underline"
                >
                  RSS
                </a>
                <a
                  href="/llms.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground underline-offset-4 hover:underline"
                >
                  llms.txt
                </a>
              </div>
            </div>
            <nav
              aria-label={copy.languageAria}
              className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-[11px] text-muted-foreground"
            >
              {SUPPORTED_LOCALES.map((loc) => {
                const isCurrent = loc === lang;
                return (
                  <Link
                    key={loc}
                    to="/"
                    search={{
                      section:
                        activeSection !== "all" ? activeSection : undefined,
                      category:
                        activeCategory !== "all" ? activeCategory : undefined,
                      lang: loc !== "en" ? loc : undefined,
                    }}
                    replace
                    hrefLang={LOCALE_META[loc].htmlLang}
                    aria-current={isCurrent ? "page" : undefined}
                    className={
                      isCurrent
                        ? "font-medium text-foreground"
                        : "hover:text-foreground underline-offset-4 hover:underline"
                    }
                  >
                    {LOCALE_META[loc].nativeLabel}
                  </Link>
                );
              })}
            </nav>
          </div>
        </footer>

        {/* Lazy Modal Dialog for Saved Stack */}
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

        {/* Lazy Modal Dialog for Card Item Detail */}
        {detailItem && (
          <React.Suspense fallback={null}>
            <ItemDetailDialog
              dialogRef={detailDialogRef}
              item={detailItem}
              lang={lang}
              localeBundle={localeBundle}
              isStarred={starredSet.has(detailItem.id)}
              currentIndex={detailIndex >= 0 ? detailIndex : undefined}
              totalCount={detailIndex >= 0 ? filteredItems.length : undefined}
              onPrev={handlePrevDetail}
              onNext={handleNextDetail}
              onClose={handleCloseDetail}
              onToggleStar={toggleStar}
              onSelectCategory={handleSelectCardCategory}
            />
          </React.Suspense>
        )}
      </div>
    </TooltipProvider>
  );
}

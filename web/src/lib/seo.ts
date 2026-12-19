import {
  DIRECTORY_DATA,
  getCategoryTitle,
  getItemDescription,
  getItemTitle,
  getSectionTitle,
  getSubgroupTitle,
  itemMatchesQuery,
  type DirectoryItem,
  type DirectorySectionId,
  type DirectorySortId,
  type Locale,
  type LocaleBundle,
} from "@/lib/catalog";
import {
  getCopy,
  LOCALE_META,
  resolveLocale,
  SUPPORTED_LOCALES,
} from "@/lib/i18n";

export const SITE_NAME = "Awesome Blender";
export const SITE_URL = (
  import.meta.env.VITE_SITE_URL || "https://awesome-blender.vercel.app"
).replace(/\/+$/, "");
export const OG_IMAGE_URL = `${SITE_URL}/og-image.jpg`;

const DAY_MS = 86_400_000;

// Discovery lenses are derived from the directory's own GitHub metadata, using
// the newest recorded push as the reference point so SSR and the client agree.
const LATEST_ACTIVITY_MS = DIRECTORY_DATA.items.reduce(
  (latest, item) => Math.max(latest, Date.parse(item.githubPushedAt ?? "") || 0),
  0
);

const TRENDING_SCORES = new Map<string, number>();
const GEM_SCORES = new Map<string, number>();

for (const item of DIRECTORY_DATA.items) {
  const pushedMs = Date.parse(item.githubPushedAt ?? "") || 0;
  const ageDays = pushedMs ? Math.max(0, (LATEST_ACTIVITY_MS - pushedMs) / DAY_MS) : Infinity;
  const activity = Number.isFinite(ageDays) ? Math.max(0, 5 - ageDays / 21) : 0;
  const stars = item.githubStars ?? 0;
  const freshBonus = item.isNew ? 0.35 : 0;

  TRENDING_SCORES.set(
    item.id,
    Math.log10(stars + 1) * 2.35 + activity + freshBonus
  );

  if (stars >= 30 && stars <= 500 && ageDays <= 180) {
    GEM_SCORES.set(item.id, activity + (500 - stars) / 800);
  }
}

export interface SeoFilterInput {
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

export function filterDirectoryItems(
  input: SeoFilterInput,
  searchOverride?: string,
  bundle: LocaleBundle | null = null
): DirectoryItem[] {
  const activeSection = input.section ?? "all";
  const activeCategory = input.category ?? "all";
  const activeSubgroup = input.subgroup ?? "all";
  const activePrice = input.price ?? "all";
  const activePlatform = input.platform ?? "all";
  const activeLicense = input.license ?? "all";
  const activeRecent = Boolean(input.recent);
  const activeSort = input.sort ?? "added";
  const qLower = (searchOverride ?? input.q ?? "").trim().toLowerCase();

  const filtered = DIRECTORY_DATA.items.filter((item) => {
    if (activeRecent && !item.isNew) return false;
    if (activeSection !== "all" && item.sectionId !== activeSection) {
      return false;
    }
    if (activeCategory !== "all" && item.categorySlug !== activeCategory) {
      return false;
    }
    if (activeSubgroup !== "all" && item.subgroupId !== activeSubgroup) {
      return false;
    }
    if (activePrice === "free" && !item.isFree) return false;
    if (activePrice === "paid" && !item.isPaid) return false;

    if (activePlatform !== "all" && !item.platforms.includes(activePlatform)) {
      return false;
    }

    if (activeLicense !== "all") {
      if (activeLicense === "cc") {
        if (!item.licenses.includes("cc") && !item.licenses.includes("by")) {
          return false;
        }
      } else if (!item.licenses.includes(activeLicense)) {
        return false;
      }
    }

    if (qLower && !itemMatchesQuery(item, qLower, bundle)) {
      return false;
    }

    return true;
  });

  const visible =
    activeSort === "gems" ? filtered.filter((item) => GEM_SCORES.has(item.id)) : filtered;

  if (activeSort === "curated") {
    return visible;
  }

  return [...visible].sort((a, b) => {
    if (activeSort === "trending") {
      return (
        (TRENDING_SCORES.get(b.id) ?? 0) - (TRENDING_SCORES.get(a.id) ?? 0) ||
        (b.githubStars ?? -1) - (a.githubStars ?? -1) ||
        a.line - b.line
      );
    }
    if (activeSort === "gems") {
      return (
        (GEM_SCORES.get(b.id) ?? 0) - (GEM_SCORES.get(a.id) ?? 0) ||
        a.line - b.line
      );
    }
    if (activeSort === "added") {
      const aAdded = a.addedAt ?? "";
      const bAdded = b.addedAt ?? "";
      if (bAdded !== aAdded) return bAdded.localeCompare(aAdded);
      return a.line - b.line;
    }
    if (activeSort === "stars") {
      const aStars = a.githubStars ?? -1;
      const bStars = b.githubStars ?? -1;
      if (bStars !== aStars) return bStars - aStars;
      return a.line - b.line;
    }
    if (activeSort === "updated") {
      const aDate = a.githubPushedAt ?? "";
      const bDate = b.githubPushedAt ?? "";
      if (bDate !== aDate) return bDate.localeCompare(aDate);
      return a.line - b.line;
    }
    if (activeSort === "name") {
      const aTitle = getItemTitle(a, bundle);
      const bTitle = getItemTitle(b, bundle);
      return aTitle.localeCompare(bTitle);
    }
    if (activeSort === "free") {
      const aScore = a.licenses.length > 0 ? 2 : a.isFree ? 1 : 0;
      const bScore = b.licenses.length > 0 ? 2 : b.isFree ? 1 : 0;
      if (bScore !== aScore) return bScore - aScore;
      return a.line - b.line;
    }
    if (activeSort === "extensions") {
      const aScore =
        a.platforms.includes("extensions") || a.blenderExtensionId
          ? 2
          : a.platforms.includes("open-source") || a.githubRepo
            ? 1
            : 0;
      const bScore =
        b.platforms.includes("extensions") || b.blenderExtensionId
          ? 2
          : b.platforms.includes("open-source") || b.githubRepo
            ? 1
            : 0;
      if (bScore !== aScore) return bScore - aScore;
      return a.line - b.line;
    }
    return 0;
  });
}

function buildCanonicalQueryUrl(
  params: Pick<SeoFilterInput, "section" | "category" | "lang">,
  langOverride?: Locale
): string {
  const sp = new URLSearchParams();
  if (params.section && params.section !== "all") {
    sp.set("section", params.section);
  }
  if (params.category && params.category !== "all") {
    sp.set("category", params.category);
  }
  const effectiveLang = langOverride ?? params.lang;
  if (effectiveLang && effectiveLang !== "en") {
    sp.set("lang", effectiveLang);
  }
  const qs = sp.toString();
  return qs ? `${SITE_URL}/?${qs}` : `${SITE_URL}/`;
}

export function buildDirectorySeo(
  input: SeoFilterInput,
  bundle: LocaleBundle | null = null
) {
  const lang = resolveLocale(input.lang);
  const copy = getCopy(lang);
  const localeMeta = LOCALE_META[lang];
  const activeSection = input.section ?? "all";
  const activeCategory = input.category ?? "all";
  const activeSubgroup = input.subgroup ?? "all";
  const q = input.q?.trim() ?? "";

  const sectionObj =
    activeSection !== "all"
      ? DIRECTORY_DATA.sections.find((s) => s.id === activeSection) ?? null
      : null;

  const categoryObj =
    activeCategory !== "all"
      ? DIRECTORY_DATA.categories.find(
          (c) =>
            c.slug === activeCategory &&
            (activeSection === "all" || c.sectionId === activeSection)
        ) ?? null
      : null;

  const subgroupObj =
    categoryObj && activeSubgroup !== "all"
      ? categoryObj.subgroups.find((sg) => sg.id === activeSubgroup) ?? null
      : null;

  const matchedItems = filterDirectoryItems(input, undefined, bundle);
  const count = matchedItems.length;

  const hasFacetNoise =
    Boolean(q) ||
    Boolean(input.subgroup) ||
    Boolean(input.recent) ||
    (input.price && input.price !== "all") ||
    (input.platform && input.platform !== "all") ||
    (input.license && input.license !== "all");

  const robotsContent = hasFacetNoise
    ? "noindex, follow"
    : "index, follow, max-image-preview:large, max-snippet:-1";

  const canonicalSection =
    sectionObj?.id ?? categoryObj?.sectionId ?? undefined;
  const canonicalCategory = categoryObj?.slug ?? undefined;

  const canonicalUrl = buildCanonicalQueryUrl({
    section: canonicalSection,
    category: canonicalCategory,
    lang,
  });
  const alternateUrls = SUPPORTED_LOCALES.map((loc) => ({
    hrefLang: loc,
    href: buildCanonicalQueryUrl(
      { section: canonicalSection, category: canonicalCategory },
      loc
    ),
  }));
  const defaultAlternateUrl = buildCanonicalQueryUrl(
    { section: canonicalSection, category: canonicalCategory },
    "en"
  );

  let heading = copy.seoDefaultHeading;
  let subtitle = copy.seoDefaultSubtitle;
  let title = copy.seoDefaultTitle(DIRECTORY_DATA.totalCount, SITE_NAME);
  let description = subtitle;

  if (q) {
    heading = copy.seoSearchHeading(q);
    subtitle = copy.seoSearchSubtitle(q, count);
    title = copy.seoSearchTitle(q, SITE_NAME);
    description = subtitle;
  } else if (categoryObj) {
    const catName = getCategoryTitle(categoryObj, bundle);
    const parentSec = DIRECTORY_DATA.sections.find(
      (s) => s.id === categoryObj.sectionId
    );
    const secName = parentSec ? getSectionTitle(parentSec, bundle) : "";
    const sgName = subgroupObj
      ? getSubgroupTitle(categoryObj.id, subgroupObj, bundle)
      : null;

    heading = sgName ? `${catName} · ${sgName}` : catName;
    subtitle = copy.seoCategorySubtitle(secName, catName, sgName);
    title = copy.seoCategoryTitle(heading, count, secName, SITE_NAME);
    description = subtitle;
  } else if (sectionObj) {
    const secName = getSectionTitle(sectionObj, bundle);
    heading =
      sectionObj.id === "ai-mcp" ? "Blender AI & MCP" : `Blender ${secName}`;
    subtitle = copy.seoSectionSubtitle(sectionObj.id, secName);
    title = copy.seoSectionTitle(secName, count, SITE_NAME);
    description = subtitle;
  }

  const breadcrumbItems: Array<{
    "@type": "ListItem";
    position: number;
    name: string;
    item: string;
  }> = [
    {
      "@type": "ListItem",
      position: 1,
      name: SITE_NAME,
      item: buildCanonicalQueryUrl({}, lang),
    },
  ];

  if (canonicalSection) {
    const sec = DIRECTORY_DATA.sections.find((s) => s.id === canonicalSection);
    if (sec) {
      breadcrumbItems.push({
        "@type": "ListItem",
        position: breadcrumbItems.length + 1,
        name: getSectionTitle(sec, bundle),
        item: buildCanonicalQueryUrl({ section: sec.id, lang }),
      });
    }
  }

  if (categoryObj) {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: breadcrumbItems.length + 1,
      name: getCategoryTitle(categoryObj, bundle),
      item: canonicalUrl,
    });
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        description:
          "Curated directory of downloadable Blender add-ons, official extensions, 3D assets, HDRIs, and standalone tools.",
        inLanguage: [...SUPPORTED_LOCALES],
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "CollectionPage",
        "@id": `${canonicalUrl}#collection`,
        url: canonicalUrl,
        name: heading,
        description,
        inLanguage: localeMeta.htmlLang,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: count,
          itemListElement: matchedItems.slice(0, 24).map((item, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: getItemTitle(item, bundle),
            description: getItemDescription(item, bundle),
            url: item.url ?? canonicalUrl,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbItems,
      },
    ],
  };

  return {
    lang,
    ogLocale: localeMeta.ogLocale,
    heading,
    subtitle,
    title,
    description,
    robotsContent,
    canonicalUrl,
    alternateUrls,
    defaultAlternateUrl,
    matchedItems,
    jsonLd,
  };
}

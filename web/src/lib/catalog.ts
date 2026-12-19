import rawCatalogJson from "@/data/directory_lite.json";
import rawGithubMetaJson from "@/data/github_meta.json";
import rawExtensionVisualsJson from "@/data/extension_visuals.json";
import type {
  LicenseCode,
  Locale,
  MediaType,
  PlatformTag,
  SecondaryLinkType,
} from "@/data/schema";
import type { LocaleBundle } from "@/lib/i18n";

interface GithubRepoMeta {
  stars: number;
  pushedAt: string | null;
  customOgImage: string | null;
  isArchived?: boolean;
}

export interface LiteSecondaryLink {
  label: string;
  url: string;
  type: SecondaryLinkType;
}

export interface LiteSubgroup {
  id: string;
  line: number;
  title: string;
  url: string | null;
  mediaType: MediaType | null;
}

export interface LiteCatalogEntry {
  id: string;
  line: number;
  sectionId: string;
  categoryId: string;
  subgroupId: string | null;
  subgroup?: string | null;
  title: string;
  url: string | null;
  description: string;
  secondaryLinks: LiteSecondaryLink[];
  isPaid: boolean;
  isFree: boolean;
  licenses: LicenseCode[];
  mediaType: MediaType | null;
  platforms: PlatformTag[];
  githubRepo: string | null;
  blenderExtensionId: string | null;
  addedAt?: string | null;
  install?: string | null;
  engines?: string[];
  agent?: string[];
  blenderMin?: string;
}

interface LiteCatalogCategory {
  id: string;
  slug: string;
  sectionId: string;
  line: number;
  emoji: string | null;
  title: string;
  subgroups: LiteSubgroup[];
  entries: LiteCatalogEntry[];
}

interface LiteCatalogSection {
  id: string;
  line: number;
  emoji: string | null;
  title: string;
  categories: LiteCatalogCategory[];
}

interface LiteCatalogData {
  sections: LiteCatalogSection[];
}

interface ExtensionVisual {
    iconUrl: string | null;
    previewImageUrl: string | null;
}

const extensionVisualMap = rawExtensionVisualsJson as unknown as Record<
    string,
    ExtensionVisual
>;

const rawCatalog = rawCatalogJson as unknown as LiteCatalogData;
// Official app marks that are more reliable than generic favicon lookups.
const AVATAR_OVERRIDES: Record<string, string> = {
    blockbench: "https://blockbench.net/favicon.png",
};

const githubMetaMap = rawGithubMetaJson as unknown as Record<
  string,
  GithubRepoMeta
>;

export const REPO_STARS: number | null =
  githubMetaMap["agmmnn/awesome-blender"]?.stars ?? null;

export type DirectorySectionId =
  | "add-ons"
  | "ai-mcp"
  | "resources"
  | "standalone"
  | "tutorials"
  | "social";

export type DirectorySortId =
  | "curated"
  | "added"
  | "trending"
  | "gems"
  | "stars"
  | "updated"
  | "extensions"
  | "free"
  | "name";

const ALLOWED_SECTIONS = new Set<string>([
  "add-ons",
  "ai-mcp",
  "resources",
  "standalone",
  "tutorials",
  "social",
]);

const EXCLUDED_CATEGORY_IDS = new Set<string>([
  "resources/art-reference",
  "resources/related-awesome-lists",
]);

export interface DirectoryItem extends LiteCatalogEntry {
  slug: string;
  sectionId: DirectorySectionId;
  sectionTitle: string;
  categoryTitle: string;
  categorySlug: string;
  categoryEmoji: string | null;
  addedAt: string | null;
  isNew: boolean;
  githubStars: number | null;
  githubPushedAt: string | null;
  avatarUrl: string | null;
  previewImageUrl: string | null;
  previewImageUrls: string[];
  domainLabel: string | null;
  searchText: string;
}

function extractYoutubeVideoId(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = parsed.pathname.slice(1).split("/")[0];
      return id || null;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      return parsed.searchParams.get("v");
    }
  } catch {}
  return null;
}

function deriveVisualMeta(entry: LiteCatalogEntry) {
  const ghMeta = entry.githubRepo
    ? githubMetaMap[entry.githubRepo] ?? null
    : null;
  const githubOwner = entry.githubRepo
    ? entry.githubRepo.split("/")[0] || null
    : null;

  let hostname: string | null = null;
  if (entry.url) {
    try {
      hostname = new URL(entry.url).hostname.replace(/^www\./, "");
    } catch {}
  }

  // Project-owned sites give a more accurate high-res mark than the maintainer's
  // personal GitHub avatar (for example, Blockbench uses its own cube favicon).
  // GitHub Pages only inherits the owner avatar, so keep that useful fallback.
  const isGithub = hostname === "github.com";
  const isGithubPages = Boolean(hostname?.endsWith(".github.io"));
  const faviconUrl = hostname
    ? `https://www.google.com/s2/favicons?domain=${hostname}&sz=128`
    : null;
  const extensionVisual = entry.blenderExtensionId
    ? extensionVisualMap[entry.blenderExtensionId] ?? null
    : null;
  const extensionMark =
    extensionVisual?.iconUrl ?? extensionVisual?.previewImageUrl ?? null;

  const avatarUrl =
    AVATAR_OVERRIDES[entry.id] ??
    extensionMark ??
    (hostname && !isGithub && !isGithubPages
      ? faviconUrl
      : githubOwner
        ? `https://github.com/${githubOwner}.png?size=128`
        : faviconUrl);

  const ytId = extractYoutubeVideoId(entry.url);
  const previewImageUrls = ytId
    ? ["hqdefault", "hq1", "hq2", "hq3"].map(
        (name) => `https://i.ytimg.com/vi/${ytId}/${name}.jpg`
      )
    : extensionVisual?.previewImageUrl
      ? [extensionVisual.previewImageUrl]
      : ghMeta?.customOgImage
        ? [ghMeta.customOgImage]
        : [];
  const previewImageUrl = previewImageUrls[0] ?? null;

  const domainLabel =
    hostname === "github.com" && entry.githubRepo
      ? entry.githubRepo
      : hostname;

  return {
    githubStars: ghMeta?.stars ?? null,
    githubPushedAt: ghMeta?.pushedAt ?? null,
    avatarUrl,
    previewImageUrl,
    previewImageUrls,
    domainLabel,
  };
}

export interface DirectoryCategory {
  id: string;
  slug: string;
  sectionId: DirectorySectionId;
  emoji: string | null;
  title: string;
  subgroups: LiteSubgroup[];
  itemCount: number;
}

export interface DirectorySection {
  id: DirectorySectionId;
  emoji: string | null;
  title: string;
  categories: DirectoryCategory[];
  itemCount: number;
}

export function getSectionTitle(
  sec: Pick<DirectorySection, "id" | "title">,
  bundle: LocaleBundle | null
): string {
  return bundle?.sections[sec.id] || sec.title;
}

export function getCategoryTitle(
  cat: Pick<DirectoryCategory, "id" | "title">,
  bundle: LocaleBundle | null
): string {
  return bundle?.categories[cat.id] || cat.title;
}

export function getSubgroupTitle(
  categoryId: string,
  sg: Pick<LiteSubgroup, "id" | "title">,
  bundle: LocaleBundle | null
): string {
  return bundle?.subgroups[`${categoryId}/${sg.id}`] || sg.title;
}

export function getItemTitle(
  item: Pick<DirectoryItem, "id" | "title">,
  bundle: LocaleBundle | null
): string {
  return bundle?.entries[item.id]?.t || item.title;
}

export function getItemDescription(
  item: Pick<DirectoryItem, "id" | "description">,
  bundle: LocaleBundle | null
): string {
  return bundle?.entries[item.id]?.d || item.description;
}

export function getItemSectionTitle(
  item: Pick<DirectoryItem, "sectionId" | "sectionTitle">,
  bundle: LocaleBundle | null
): string {
  return bundle?.sections[item.sectionId] || item.sectionTitle;
}

export function getItemCategoryTitle(
  item: Pick<DirectoryItem, "categoryId" | "categoryTitle">,
  bundle: LocaleBundle | null
): string {
  return bundle?.categories[item.categoryId] || item.categoryTitle;
}

export function getItemSubgroupTitle(
  item: Pick<DirectoryItem, "categoryId" | "subgroupId" | "subgroup">,
  bundle: LocaleBundle | null
): string | null {
  if (!item.subgroup && !item.subgroupId) return null;
  if (item.subgroupId) {
    const tr = bundle?.subgroups[`${item.categoryId}/${item.subgroupId}`];
    if (tr) return tr;
  }
  return item.subgroup ?? null;
}

export function getItemSecondaryLinkLabel(
  item: Pick<DirectoryItem, "id" | "secondaryLinks">,
  idx: number,
  bundle: LocaleBundle | null
): string {
  return (
    bundle?.entries[item.id]?.l?.[idx] || item.secondaryLinks[idx]?.label || ""
  );
}

export function itemMatchesQuery(
  item: DirectoryItem,
  qLower: string,
  bundle: LocaleBundle | null
): boolean {
  if (!qLower) return true;
  if (item.searchText.includes(qLower)) return true;
  if (!bundle) return false;
  const localHaystack = [
    bundle.entries[item.id]?.t ?? "",
    bundle.entries[item.id]?.d ?? "",
    bundle.categories[item.categoryId] ?? "",
    item.subgroupId
      ? bundle.subgroups[`${item.categoryId}/${item.subgroupId}`] ?? ""
      : "",
  ]
    .join(" ")
    .toLowerCase();
  return localHaystack.includes(qLower);
}

function buildDirectoryData() {
  const sections: DirectorySection[] = [];
  const categories: DirectoryCategory[] = [];
  const items: DirectoryItem[] = [];
  const usedSlugs = new Set<string>();

  for (const sec of rawCatalog.sections) {
    if (!ALLOWED_SECTIONS.has(sec.id)) continue;
    const sectionId = sec.id as DirectorySectionId;
    const secCategories: DirectoryCategory[] = [];
    let secItemCount = 0;

    for (const cat of sec.categories) {
      if (EXCLUDED_CATEGORY_IDS.has(cat.id)) continue;

      const validEntries = cat.entries.filter((e) => Boolean(e.url));
      if (validEntries.length === 0) continue;

      const activeSubgroupIds = new Set(
        validEntries.map((e) => e.subgroupId).filter(Boolean)
      );
      const validSubgroups = cat.subgroups.filter((sg) =>
        activeSubgroupIds.has(sg.id)
      );

      const dirCat: DirectoryCategory = {
        id: cat.id,
        slug: cat.slug,
        sectionId,
        emoji: cat.emoji,
        title: cat.title,
        subgroups: validSubgroups,
        itemCount: validEntries.length,
      };

      secCategories.push(dirCat);
      categories.push(dirCat);
      secItemCount += validEntries.length;

      for (const entry of validEntries) {
        const baseSlug = entry.id.replace(/^L\d+-/, "") || entry.id;
        let slug = baseSlug;
        if (usedSlugs.has(slug)) {
          slug = `${baseSlug}-${cat.slug}`;
        }
        if (usedSlugs.has(slug)) {
          slug = entry.id.toLowerCase();
        }
        usedSlugs.add(slug);

        const searchText = [
          entry.title,
          entry.description,
          cat.title,
          entry.subgroup ?? "",
          entry.githubRepo ?? "",
          entry.blenderExtensionId ?? "",
        ]
          .join(" ")
          .toLowerCase();

        items.push({
          ...entry,
          ...deriveVisualMeta(entry),
          slug,
          sectionId,
          sectionTitle: sec.title,
          categoryTitle: cat.title,
          categorySlug: cat.slug,
          categoryEmoji: cat.emoji,
          addedAt: entry.addedAt ?? null,
          isNew: false,
          searchText,
        });
      }
    }

    sections.push({
      id: sectionId,
      emoji: sec.emoji,
      title: sec.title,
      categories: secCategories,
      itemCount: secItemCount,
    });
  }

  let latestAddedDate: string | null = null;
  for (const item of items) {
    if (item.addedAt && (!latestAddedDate || item.addedAt > latestAddedDate)) {
      latestAddedDate = item.addedAt;
    }
  }
  if (latestAddedDate) {
    const [y, m, d] = latestAddedDate.split("-").map(Number);
    const cutoffMs = Date.UTC(y, m - 1, d) - 14 * 86_400_000;
    const cutoffIso = new Date(cutoffMs).toISOString().slice(0, 10);
    for (const item of items) {
      if (item.addedAt && item.addedAt >= cutoffIso) {
        item.isNew = true;
      }
    }
  }

  const totalCount = items.length;
  const freeCount = items.filter((i) => i.isFree).length;
  const paidCount = items.filter((i) => i.isPaid).length;
  const extensionsCount = items.filter((i) =>
    i.platforms.includes("extensions")
  ).length;
  const openSourceCount = items.filter((i) =>
    i.platforms.includes("open-source")
  ).length;
  const newCount = items.filter((i) => i.isNew).length;

  return {
    sections,
    categories,
    items,
    totalCount,
    freeCount,
    paidCount,
    extensionsCount,
    openSourceCount,
    newCount,
  };
}

export const DIRECTORY_DATA = buildDirectoryData();

export type { Locale, LocaleBundle };

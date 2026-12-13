export const SUPPORTED_LOCALES = ["en", "zh"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export interface LocaleMeta {
  code: Locale;
  shortLabel: string;
  nativeLabel: string;
  htmlLang: string;
  ogLocale: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: {
    code: "en",
    shortLabel: "EN",
    nativeLabel: "English",
    htmlLang: "en",
    ogLocale: "en_US",
  },
  zh: {
    code: "zh",
    shortLabel: "中文",
    nativeLabel: "简体中文",
    htmlLang: "zh-CN",
    ogLocale: "zh_CN",
  },
};

export function isSupportedLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

export function resolveLocale(value: unknown): Locale {
  return isSupportedLocale(value) ? value : "en";
}

export interface LocaleBundle {
  sections: Record<string, string>;
  categories: Record<string, string>;
  subgroups: Record<string, string>;
  entries: Record<string, { t?: string; d?: string; l?: string[] }>;
}

const LOCALE_LOADERS: Partial<
  Record<Locale, () => Promise<{ default: LocaleBundle }>>
> = {
  zh: () => import("@/data/i18n/zh.json"),
};

const localeBundleCache = new Map<Locale, LocaleBundle>();

export function getCachedLocaleBundle(lang: Locale): LocaleBundle | null {
  if (lang === "en") return null;
  return localeBundleCache.get(lang) ?? null;
}

export async function loadLocaleBundle(
  lang: Locale
): Promise<LocaleBundle | null> {
  if (lang === "en") return null;
  const cached = localeBundleCache.get(lang);
  if (cached) return cached;
  const loader = LOCALE_LOADERS[lang];
  if (!loader) return null;
  const mod = await loader();
  localeBundleCache.set(lang, mod.default);
  return mod.default;
}

export interface UiCopy {
  all: string;
  allCategories: string;
  saved: string;
  savedTooltip: string;
  rssTooltip: string;
  githubTooltip: (stars: number | null) => string;
  languageAria: string;
  searchPlaceholder: string;
  pricingAll: string;
  pricingFree: string;
  pricingPaid: string;
  sourcesAll: string;
  openSource: string;
  licensesAll: string;
  reset: string;
  resetAll: string;
  showingCount: (count: number) => { prefix: string; suffix: string };
  chipFree: string;
  chipPaid: string;
  chipNew: string;
  sortAdded: string;
  sortCurated: string;
  sortStars: string;
  sortUpdated: string;
  sortExtensions: string;
  sortFree: string;
  sortName: string;
  showMore: (remaining: number) => string;
  emptyTitle: string;
  emptySubtitle: string;
  footerTagline: string;
  footerRecent: string;
  // Card & Detail
  newBadge: string;
  addedOn: (date: string) => string;
  addedShort: (date: string) => string;
  extTooltip: string;
  extAria: string;
  saveToStack: string;
  savedInStack: string;
  removeFromSaved: string;
  openWebsite: string;
  openWebsiteShort: string;
  openWebsiteFor: (title: string) => string;
  openWebsiteAria: (title: string) => string;
  paidBadge: string;
  paidBadgeFull: string;
  paidTooltip: string;
  freeBadge: string;
  freeBadgeFull: string;
  freeTooltip: string;
  githubStarsTooltip: (
    stars: number,
    updated: { monthYear: string; relativeLabel: string; isStale: boolean } | null
  ) => string;
  updatedBadge: (monthYear: string, relativeLabel: string) => string;
  prevItem: string;
  nextItem: string;
  copyLink: string;
  copied: string;
  copiedExclaim: string;
  copyShareLink: (slug: string) => string;
  descriptionHeading: string;
  licenseHeading: string;
  linksHeading: string;
  close: string;
  // Saved Stack Dialog
  stackTitle: string;
  stackEmpty: string;
  clearAll: string;
  copyMarkdown: string;
  copiedMarkdown: string;
  // Dates
  months: readonly string[];
  formatMonthYear: (year: number, month: number, monthName: string) => string;
  formatFullDate: (
    year: number,
    month: number,
    day: number,
    monthName: string
  ) => string;
  relThisWeek: string;
  relWeeksAgo: (n: number) => string;
  relMonthsAgo: (n: number) => string;
  relYearsAgo: (n: number) => string;
  // Licenses & Media
  licenseShort: Record<string, { label: string; tooltip: string }>;
  licenseLong: Record<string, string>;
  mediaLabels: Record<"video" | "playlist" | "channel" | "doc" | "course", string>;
  // SEO
  seoDefaultHeading: string;
  seoDefaultSubtitle: string;
  seoDefaultTitle: (total: number, siteName: string) => string;
  seoSearchHeading: (q: string) => string;
  seoSearchSubtitle: (q: string, count: number) => string;
  seoSearchTitle: (q: string, siteName: string) => string;
  seoCategorySubtitle: (
    secName: string,
    catName: string,
    sgName: string | null
  ) => string;
  seoCategoryTitle: (
    heading: string,
    count: number,
    secName: string,
    siteName: string
  ) => string;
  seoSectionSubtitle: (sectionId: string, secName: string) => string;
  seoSectionTitle: (secName: string, count: number, siteName: string) => string;
}

const EN_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const UI_COPY: Record<Locale, UiCopy> = {
  en: {
    all: "All",
    allCategories: "All Categories",
    saved: "Saved",
    savedTooltip: "View and export your bookmarked items",
    rssTooltip: "RSS Feed — Subscribe to new additions",
    githubTooltip: (stars) =>
      `GitHub Repository (agmmnn/awesome-blender${stars !== null ? ` · ★ ${stars.toLocaleString()}` : ""})`,
    languageAria: "Language",
    searchPlaceholder:
      "Search add-ons, AI & MCP, 3D assets, standalone tools, or GitHub repos...",
    pricingAll: "All Pricing",
    pricingFree: "Free Only",
    pricingPaid: "Paid",
    sourcesAll: "All Sources",
    openSource: "Open Source",
    licensesAll: "All Licenses",
    reset: "Reset",
    resetAll: "Reset filters",
    showingCount: (count) => ({
      prefix: "Showing ",
      suffix: count === 1 ? " item" : " items",
    }),
    chipFree: "Free Only",
    chipPaid: "Paid",
    chipNew: "✨ New",
    sortAdded: "Sort: Recently Added",
    sortCurated: "Sort: Curated",
    sortStars: "Sort: Most Stars",
    sortUpdated: "Sort: Recently Updated",
    sortExtensions: "Sort: Extensions First",
    sortFree: "Sort: Open Source & Free",
    sortName: "Sort: Name (A–Z)",
    showMore: (remaining) => `Show more (${remaining} remaining)`,
    emptyTitle: "No matching items found",
    emptySubtitle:
      "Try adjusting your filters or searching with a broader keyword.",
    footerTagline:
      "Curated downloadable add-ons, 3D assets, and standalone tools.",
    footerRecent: "Recent",
    newBadge: "✨ New",
    addedOn: (date) => `Added to directory on ${date}`,
    addedShort: (date) => `Added ${date}`,
    extTooltip: "Official Blender Extension (extensions.blender.org)",
    extAria: "Open on Blender Extensions Platform",
    saveToStack: "Save to Stack",
    savedInStack: "Saved in Stack (click to remove)",
    removeFromSaved: "Remove from Saved",
    openWebsite: "Open Website",
    openWebsiteShort: "Open website (↗)",
    openWebsiteFor: (title) => `Open ${title} website directly (↗)`,
    openWebsiteAria: (title) => `Open ${title} website in new tab`,
    paidBadge: "Paid",
    paidBadgeFull: "Paid / Commercial",
    paidTooltip: "Paid / Commercial product",
    freeBadge: "Free",
    freeBadgeFull: "Free",
    freeTooltip: "Free to use",
    githubStarsTooltip: (stars, updated) =>
      `${stars.toLocaleString()} GitHub stars${
        updated
          ? ` · Last updated ${updated.monthYear} (${updated.relativeLabel}${updated.isStale ? " — inactive for 18+ months" : ""})`
          : ""
      }`,
    updatedBadge: (monthYear, relativeLabel) =>
      `Updated ${monthYear} (${relativeLabel})`,
    prevItem: "Previous item (←)",
    nextItem: "Next item (→)",
    copyLink: "Copy Link",
    copied: "Copied!",
    copiedExclaim: "Link copied!",
    copyShareLink: (slug) => `Copy shareable link (#${slug})`,
    descriptionHeading: "Description",
    licenseHeading: "License:",
    linksHeading: "Links & Platforms:",
    close: "Close",
    stackTitle: "Saved Blender Stack",
    stackEmpty:
      "No items saved yet. Click the bookmark icon on any card to build your personal Blender stack.",
    clearAll: "Clear all",
    copyMarkdown: "Copy as Markdown",
    copiedMarkdown: "Copied Markdown",
    months: EN_MONTHS,
    formatMonthYear: (year, _month, monthName) => `${monthName} ${year}`,
    formatFullDate: (year, _month, day, monthName) =>
      `${monthName} ${day}, ${year}`,
    relThisWeek: "this week",
    relWeeksAgo: (n) => `${n}w ago`,
    relMonthsAgo: (n) => `${n}mo ago`,
    relYearsAgo: (n) => `${n}y ago`,
    licenseShort: {
      gpl: {
        label: "GPL",
        tooltip: "GNU General Public License — Free & Open Source",
      },
      mit: {
        label: "MIT",
        tooltip: "MIT License — Permissive Free & Open Source",
      },
      zero: {
        label: "CC0",
        tooltip:
          "Creative Commons Zero — Public Domain (No Attribution Required)",
      },
      cc: { label: "CC", tooltip: "Creative Commons License" },
      by: {
        label: "CC-BY",
        tooltip: "Creative Commons Attribution — Free to use with credit",
      },
      nc: {
        label: "CC-NC",
        tooltip: "Creative Commons Non-Commercial",
      },
    },
    licenseLong: {
      gpl: "GPL — GNU General Public License (Free & Open Source)",
      mit: "MIT — Permissive Open Source License",
      zero: "CC0 — Creative Commons Zero (Public Domain)",
      cc: "CC — Creative Commons License",
      by: "CC-BY — Creative Commons Attribution",
      nc: "CC-NC — Creative Commons Non-Commercial",
    },
    mediaLabels: {
      video: "▷ Video",
      playlist: "☰ Playlist",
      channel: "☷ Channel",
      doc: "🧾 Docs",
      course: "📦 Course",
    },
    seoDefaultHeading: "Awesome Blender Directory",
    seoDefaultSubtitle:
      "Curated Blender add-ons, AI & MCP tools, 3D assets, HDRIs, standalone software, tutorials, and community hubs.",
    seoDefaultTitle: (total, siteName) =>
      `${siteName} — ${total} Curated Blender Add-ons, AI & MCP & 3D Tools`,
    seoSearchHeading: (q) => `Search results for “${q}”`,
    seoSearchSubtitle: (q, count) =>
      `Found ${count} Blender add-ons, assets, or tools matching “${q}”.`,
    seoSearchTitle: (q, siteName) => `Search “${q}” — ${siteName} Directory`,
    seoCategorySubtitle: (_secName, catName, sgName) =>
      `Curated Blender tools, assets, and guides in ${sgName ? `${sgName} (${catName})` : catName}.`,
    seoCategoryTitle: (heading, count, secName, siteName) =>
      `${heading} (${count}) — Blender ${secName} | ${siteName}`,
    seoSectionSubtitle: (sectionId, secName) => {
      if (sectionId === "ai-mcp") {
        return "Curated Blender AI, MCP server, agent, generative 3D, and benchmark tools.";
      }
      if (sectionId === "tutorials") {
        return "Curated Blender getting-started guides, video tutorials, playlists, official documentation, and courses.";
      }
      if (sectionId === "social") {
        return "Curated Blender communities, YouTube channels, technical blogs, challenges, and artwork showcases.";
      }
      return `Curated downloadable Blender ${secName.toLowerCase()}. Filter by license, platform, and pricing.`;
    },
    seoSectionTitle: (secName, count, siteName) =>
      `Blender ${secName} (${count}) — ${siteName} Directory`,
  },
  zh: {
    all: "全部",
    allCategories: "全部类别",
    saved: "收藏夹",
    savedTooltip: "查看并导出已收藏的插件与资源",
    rssTooltip: "RSS 订阅（最新收录资源）",
    githubTooltip: (stars) =>
      `GitHub 仓库 (agmmnn/awesome-blender${stars !== null ? ` · ★ ${stars.toLocaleString()}` : ""})`,
    languageAria: "语言",
    searchPlaceholder:
      "搜索插件、AI & MCP、3D 资产、独立工具或 GitHub 仓库...",
    pricingAll: "所有价格",
    pricingFree: "仅限免费",
    pricingPaid: "付费商业",
    sourcesAll: "所有平台",
    openSource: "开源项目",
    licensesAll: "所有协议",
    reset: "重置",
    resetAll: "重置所有筛选",
    showingCount: () => ({ prefix: "显示 ", suffix: " 个项目" }),
    chipFree: "免费",
    chipPaid: "付费",
    chipNew: "✨ 最近新增",
    sortAdded: "最近新增优先",
    sortCurated: "精选推荐排序",
    sortStars: "GitHub 星标最多",
    sortUpdated: "最近更新优先",
    sortExtensions: "官方扩展优先",
    sortFree: "开源 / 免费优先",
    sortName: "名称 (A–Z)",
    showMore: (remaining) => `加载更多 (${remaining} 项剩余)`,
    emptyTitle: "未找到匹配的插件或资源",
    emptySubtitle: "尝试清除筛选条件或使用其他关键词搜索。",
    footerTagline: "仅收录可下载、可直接使用的插件、资产与独立工具",
    footerRecent: "最近新增",
    newBadge: "✨ 新增",
    addedOn: (date) => `收录于 ${date}`,
    addedShort: (date) => `收录于 ${date}`,
    extTooltip: "Blender 官方扩展平台 (extensions.blender.org)",
    extAria: "在 Blender 官方扩展平台打开",
    saveToStack: "保存到收藏夹",
    savedInStack: "已收藏（点击移除）",
    removeFromSaved: "取消收藏",
    openWebsite: "访问网站",
    openWebsiteShort: "访问网站 (↗)",
    openWebsiteFor: (title) => `直接访问 ${title} (↗)`,
    openWebsiteAria: (title) => `在新标签页打开 ${title}`,
    paidBadge: "付费",
    paidBadgeFull: "付费商业 (Paid)",
    paidTooltip: "商业付费产品",
    freeBadge: "免费",
    freeBadgeFull: "免费 (Free)",
    freeTooltip: "免费使用",
    githubStarsTooltip: (stars, updated) =>
      `GitHub: ${stars.toLocaleString()} 星${
        updated
          ? ` · 最近更新：${updated.monthYear} (${updated.relativeLabel}${updated.isStale ? "，较久未更新" : ""})`
          : ""
      }`,
    updatedBadge: (monthYear, relativeLabel) =>
      `${monthYear} (${relativeLabel})`,
    prevItem: "上一个项目 (←)",
    nextItem: "下一个项目 (→)",
    copyLink: "复制链接",
    copied: "链接已复制",
    copiedExclaim: "链接已复制！",
    copyShareLink: (slug) => `复制分享链接 (#${slug})`,
    descriptionHeading: "简介与说明",
    licenseHeading: "开源与使用协议：",
    linksHeading: "相关链接与平台：",
    close: "关闭",
    stackTitle: "已保存的工具包",
    stackEmpty: "尚未收藏任何插件或资源。点击卡片右上角的书签图标即可添加。",
    clearAll: "清空",
    copyMarkdown: "复制为 Markdown",
    copiedMarkdown: "已复制 Markdown",
    months: EN_MONTHS,
    formatMonthYear: (year, month) => `${year}年${month}月`,
    formatFullDate: (year, month, day) => `${year}年${month}月${day}日`,
    relThisWeek: "本周",
    relWeeksAgo: (n) => `${n}周前`,
    relMonthsAgo: (n) => `${n}个月前`,
    relYearsAgo: (n) => `${n}年前`,
    licenseShort: {
      gpl: { label: "GPL", tooltip: "GNU 通用公共许可证 — 免费且开源" },
      mit: { label: "MIT", tooltip: "MIT 许可证 — 宽松免费开源" },
      zero: {
        label: "CC0",
        tooltip: "CC0 公共领域 — 可免费用于任何商业或个人用途",
      },
      cc: { label: "CC", tooltip: "知识共享 (Creative Commons) 许可证" },
      by: { label: "CC-BY", tooltip: "CC-BY 署名许可 — 署名即可免费使用" },
      nc: { label: "CC-NC", tooltip: "CC-NC 非商业性使用许可" },
    },
    licenseLong: {
      gpl: "GPL — GNU 通用公共许可证（免费开源）",
      mit: "MIT — 宽松开源许可证",
      zero: "CC0 — 知识共享零（公共领域）",
      cc: "CC — 知识共享许可证",
      by: "CC-BY — 知识共享署名许可证",
      nc: "CC-NC — 知识共享非商业性使用",
    },
    mediaLabels: {
      video: "▷ 视频",
      playlist: "☰ 播放列表",
      channel: "☷ 频道",
      doc: "🧾 文档",
      course: "📦 课程",
    },
    seoDefaultHeading: "Awesome Blender 精选目录",
    seoDefaultSubtitle:
      "精心整理的 Blender 插件、AI & MCP 工具、3D 资产、HDRI、独立软件、教程与社区资源目录。",
    seoDefaultTitle: (total, siteName) =>
      `${siteName} — ${total} 个精选 Blender 插件、AI & MCP 与 3D 资产目录`,
    seoSearchHeading: (q) => `“${q}” 的搜索结果`,
    seoSearchSubtitle: (q, count) =>
      `在 Awesome Blender 目录中找到 ${count} 个匹配“${q}”的插件或资源。`,
    seoSearchTitle: (q, siteName) => `搜索：${q} — ${siteName}`,
    seoCategorySubtitle: (secName) =>
      `${secName}分类下精选的优质 Blender 资源、工具与指南。`,
    seoCategoryTitle: (heading, count, secName, siteName) =>
      `${heading} (${count}) — ${secName} | ${siteName}`,
    seoSectionSubtitle: (sectionId, secName) => {
      if (sectionId === "ai-mcp") {
        return "精选 Blender AI、MCP 服务器、智能体、生成式 3D 与评测工具。";
      }
      if (sectionId === "tutorials") {
        return "精选 Blender 入门指南、视频教程、播放列表、官方文档与进阶课程。";
      }
      if (sectionId === "social") {
        return "精选 Blender 社区论坛、YouTube 频道、技术博客、3D 赛事挑战与艺术作品平台。";
      }
      return `精选可下载的 Blender ${secName}。支持按开源协议、平台与价格筛选。`;
    },
    seoSectionTitle: (secName, count, siteName) =>
      `Blender ${secName} (${count}) — ${siteName}`,
  },
};

export function getCopy(lang: Locale): UiCopy {
  return UI_COPY[lang] ?? UI_COPY.en;
}

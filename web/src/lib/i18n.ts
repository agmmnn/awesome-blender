export const SUPPORTED_LOCALES = ["en", "zh", "ru", "ja", "es", "fr", "tr"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export interface LocaleMeta {
  code: Locale;
  shortLabel: string;
  nativeLabel: string;
  /** Flag emoji shown beside the language name. */
  flag: string;
  htmlLang: string;
  ogLocale: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: {
    code: "en",
    flag: "🇬🇧",
    shortLabel: "EN",
    nativeLabel: "English",
    htmlLang: "en",
    ogLocale: "en_US",
  },
  zh: {
    code: "zh",
    flag: "🇨🇳",
    shortLabel: "中文",
    nativeLabel: "简体中文",
    htmlLang: "zh-CN",
    ogLocale: "zh_CN",
  },
  ru: {
    code: "ru",
    flag: "🇷🇺",
    shortLabel: "RU",
    nativeLabel: "Русский",
    htmlLang: "ru",
    ogLocale: "ru_RU",
  },
  ja: {
    code: "ja",
    flag: "🇯🇵",
    shortLabel: "日本語",
    nativeLabel: "日本語",
    htmlLang: "ja",
    ogLocale: "ja_JP",
  },
  es: {
    code: "es",
    flag: "🇪🇸",
    shortLabel: "ES",
    nativeLabel: "Español",
    htmlLang: "es",
    ogLocale: "es_ES",
  },
  fr: {
    code: "fr",
    flag: "🇫🇷",
    shortLabel: "FR",
    nativeLabel: "Français",
    htmlLang: "fr",
    ogLocale: "fr_FR",
  },
  tr: {
    code: "tr",
    flag: "🇹🇷",
    shortLabel: "TR",
    nativeLabel: "Türkçe",
    htmlLang: "tr",
    ogLocale: "tr_TR",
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
  ru: () => import("@/data/i18n/ru.json"),
  ja: () => import("@/data/i18n/ja.json"),
  es: () => import("@/data/i18n/es.json"),
  fr: () => import("@/data/i18n/fr.json"),
  tr: () => import("@/data/i18n/tr.json"),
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

const RU_MONTHS = [
  "янв",
  "фев",
  "мар",
  "апр",
  "май",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек",
] as const;

const ES_MONTHS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

const FR_MONTHS = [
  "janv",
  "févr",
  "mars",
  "avr",
  "mai",
  "juin",
  "juil",
  "août",
  "sept",
  "oct",
  "nov",
  "déc",
] as const;

const TR_MONTHS = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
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
    sortStars: "Sort: Most stars",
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
      `${siteName} — ${total} Free & Open-Source Blender Add-ons, 3D Assets & MCP Tools`,
    seoSearchHeading: (q) => `Search results for “${q}”`,
    seoSearchSubtitle: (q, count) =>
      `Found ${count} Blender add-ons, assets, or tools matching “${q}”.`,
    seoSearchTitle: (q, siteName) => `Search “${q}” — ${siteName} Directory`,
    seoCategorySubtitle: (_secName, catName, sgName) =>
      `Curated free & open-source Blender tools, assets, and guides in ${sgName ? `${sgName} (${catName})` : catName}.`,
    seoCategoryTitle: (heading, count, secName, siteName) =>
      `${count} Blender ${heading} (${secName}) — Free & Open-Source | ${siteName}`,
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
      `${count} Free & Open-Source Blender ${secName} — ${siteName}`,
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
  ru: {
    all: "Все",
    allCategories: "Все категории",
    saved: "Избранное",
    savedTooltip: "Просмотр и экспорт сохранённых инструментов",
    rssTooltip: "RSS-лента — подписка на новые добавления",
    githubTooltip: (stars) =>
      `Репозиторий GitHub (agmmnn/awesome-blender${stars !== null ? ` · ★ ${stars.toLocaleString()}` : ""})`,
    languageAria: "Язык",
    searchPlaceholder:
      "Поиск аддонов, AI & MCP, 3D-ассетов, программ или GitHub-репозиториев...",
    pricingAll: "Любая цена",
    pricingFree: "Только бесплатные",
    pricingPaid: "Платные",
    sourcesAll: "Все источники",
    openSource: "Open Source",
    licensesAll: "Все лицензии",
    reset: "Сбросить",
    resetAll: "Сбросить фильтры",
    showingCount: () => ({ prefix: "Показано: ", suffix: "" }),
    chipFree: "Бесплатные",
    chipPaid: "Платные",
    chipNew: "✨ Новые",
    sortAdded: "Сначала новые",
    sortCurated: "По порядку списка",
    sortStars: "По звёздам GitHub",
    sortUpdated: "Недавно обновлённые",
    sortExtensions: "Сначала Extensions",
    sortFree: "Сначала Open Source",
    sortName: "По названию (A–Z)",
    showMore: (remaining) => `Показать ещё (осталось ${remaining})`,
    emptyTitle: "Ничего не найдено",
    emptySubtitle:
      "Попробуйте изменить фильтры или ввести более общий запрос.",
    footerTagline:
      "Кураторский каталог аддонов, 3D-ассетов и инструментов для Blender.",
    footerRecent: "Новое",
    newBadge: "✨ Новое",
    addedOn: (date) => `Добавлено в каталог ${date}`,
    addedShort: (date) => `Добавлено ${date}`,
    extTooltip: "Официальная платформа Blender Extensions (extensions.blender.org)",
    extAria: "Открыть на Blender Extensions",
    saveToStack: "Сохранить в подборку",
    savedInStack: "В подборке (нажмите, чтобы убрать)",
    removeFromSaved: "Убрать из избранного",
    openWebsite: "Открыть сайт",
    openWebsiteShort: "Открыть сайт (↗)",
    openWebsiteFor: (title) => `Перейти на сайт ${title} (↗)`,
    openWebsiteAria: (title) => `Открыть сайт ${title} в новой вкладке`,
    paidBadge: "Платный",
    paidBadgeFull: "Платный / Коммерческий",
    paidTooltip: "Платный коммерческий продукт",
    freeBadge: "Бесплатно",
    freeBadgeFull: "Бесплатно",
    freeTooltip: "Бесплатное использование",
    githubStarsTooltip: (stars, updated) =>
      `${stars.toLocaleString()} ★ на GitHub${
        updated
          ? ` · Обновлено: ${updated.monthYear} (${updated.relativeLabel}${updated.isStale ? " — давно не обновлялось" : ""})`
          : ""
      }`,
    updatedBadge: (monthYear, relativeLabel) =>
      `Обновлено ${monthYear} (${relativeLabel})`,
    prevItem: "Предыдущий (←)",
    nextItem: "Следующий (→)",
    copyLink: "Копировать ссылку",
    copied: "Скопировано!",
    copiedExclaim: "Ссылка скопирована!",
    copyShareLink: (slug) => `Скопировать прямую ссылку (#${slug})`,
    descriptionHeading: "Описание",
    licenseHeading: "Лицензия:",
    linksHeading: "Ссылки и платформы:",
    close: "Закрыть",
    stackTitle: "Сохранённая подборка Blender",
    stackEmpty:
      "Подборка пуста. Нажмите на иконку закладки на любой карточке, чтобы собрать свой набор инструментов.",
    clearAll: "Очистить всё",
    copyMarkdown: "Копировать как Markdown",
    copiedMarkdown: "Markdown скопирован",
    months: RU_MONTHS,
    formatMonthYear: (year, _month, monthName) => `${monthName} ${year}`,
    formatFullDate: (year, _month, day, monthName) =>
      `${day} ${monthName} ${year}`,
    relThisWeek: "на этой неделе",
    relWeeksAgo: (n) => `${n} нед. назад`,
    relMonthsAgo: (n) => `${n} мес. назад`,
    relYearsAgo: (n) => `${n} г. назад`,
    licenseShort: {
      gpl: { label: "GPL", tooltip: "GNU GPL — свободная открытая лицензия" },
      mit: { label: "MIT", tooltip: "Лицензия MIT — пермиссивный Open Source" },
      zero: {
        label: "CC0",
        tooltip: "CC0 — общественное достояние (без указания авторства)",
      },
      cc: { label: "CC", tooltip: "Лицензия Creative Commons" },
      by: {
        label: "CC-BY",
        tooltip: "CC-BY — бесплатно с указанием автора",
      },
      nc: { label: "CC-NC", tooltip: "CC-NC — некоммерческое использование" },
    },
    licenseLong: {
      gpl: "GPL — GNU General Public License (бесплатно и открыто)",
      mit: "MIT — пермиссивная лицензия Open Source",
      zero: "CC0 — Creative Commons Zero (общественное достояние)",
      cc: "CC — лицензия Creative Commons",
      by: "CC-BY — Creative Commons с указанием авторства",
      nc: "CC-NC — некоммерческая лицензия Creative Commons",
    },
    mediaLabels: {
      video: "▷ Видео",
      playlist: "☰ Плейлист",
      channel: "☷ Канал",
      doc: "🧾 Доки",
      course: "📦 Курс",
    },
    seoDefaultHeading: "Каталог Awesome Blender",
    seoDefaultSubtitle:
      "Кураторский каталог аддонов Blender, инструментов AI и MCP, 3D-ассетов, HDRI, программ, туториалов и сообществ.",
    seoDefaultTitle: (total, siteName) =>
      `${siteName} — ${total} аддонов Blender, AI/MCP и 3D-ресурсов`,
    seoSearchHeading: (q) => `Результаты поиска: «${q}»`,
    seoSearchSubtitle: (q, count) =>
      `В каталоге Awesome Blender найдено ${count} ресурсов по запросу «${q}».`,
    seoSearchTitle: (q, siteName) => `Поиск «${q}» — ${siteName}`,
    seoCategorySubtitle: (secName, catName, sgName) =>
      `Подборка лучших инструментов и ресурсов Blender в разделе ${sgName ? `${sgName} (${catName})` : catName} (${secName}).`,
    seoCategoryTitle: (heading, count, secName, siteName) =>
      `${heading} (${count}) — ${secName} | ${siteName}`,
    seoSectionSubtitle: (sectionId, secName) => {
      if (sectionId === "ai-mcp") {
        return "Подборка инструментов AI, MCP-серверов, агентов, генеративного 3D и бенчмарков для Blender.";
      }
      if (sectionId === "tutorials") {
        return "Подборка руководств, видеотуториалов, плейлистов, официальной документации и курсов по Blender.";
      }
      if (sectionId === "social") {
        return "Сообщества Blender, YouTube-каналы, блоги, челленджи и галереи 3D-работ.";
      }
      return `Кураторская подборка раздела «${secName}» для Blender с фильтрацией по лицензии, платформе и цене.`;
    },
    seoSectionTitle: (secName, count, siteName) =>
      `Blender ${secName} (${count}) — ${siteName}`,
  },
  ja: {
    all: "すべて",
    allCategories: "すべてのカテゴリ",
    saved: "保存済み",
    savedTooltip: "ブックマークした項目を表示・エクスポート",
    rssTooltip: "RSS フィード — 新着リソースを購読",
    githubTooltip: (stars) =>
      `GitHub リポジトリ (agmmnn/awesome-blender${stars !== null ? ` · ★ ${stars.toLocaleString()}` : ""})`,
    languageAria: "言語",
    searchPlaceholder:
      "アドオン、AI & MCP、3Dアセット、ツール、GitHubリポジトリを検索...",
    pricingAll: "すべての価格",
    pricingFree: "無料のみ",
    pricingPaid: "有料",
    sourcesAll: "すべての配布元",
    openSource: "オープンソース",
    licensesAll: "すべてのライセンス",
    reset: "リセット",
    resetAll: "フィルターをリセット",
    showingCount: () => ({ prefix: "", suffix: " 件を表示" }),
    chipFree: "無料のみ",
    chipPaid: "有料",
    chipNew: "✨ 新着",
    sortAdded: "新着順",
    sortCurated: "おすすめ順",
    sortStars: "GitHub スター数順",
    sortUpdated: "最終更新順",
    sortExtensions: "公式拡張優先",
    sortFree: "オープンソース・無料優先",
    sortName: "名前順 (A–Z)",
    showMore: (remaining) => `さらに表示（残り ${remaining} 件）`,
    emptyTitle: "該当する項目が見つかりません",
    emptySubtitle:
      "フィルターを解除するか、別のキーワードで検索してみてください。",
    footerTagline:
      "ダウンロード・導入できる厳選 Blender アドオン、3Dアセット、スタンドアロンツール集。",
    footerRecent: "新着",
    newBadge: "✨ 新着",
    addedOn: (date) => `${date} に追加`,
    addedShort: (date) => `${date} 追加`,
    extTooltip: "公式 Blender Extensions プラットフォーム (extensions.blender.org)",
    extAria: "Blender Extensions で開く",
    saveToStack: "スタックに保存",
    savedInStack: "保存済み（クリックで解除）",
    removeFromSaved: "保存を解除",
    openWebsite: "サイトを開く",
    openWebsiteShort: "サイトを開く (↗)",
    openWebsiteFor: (title) => `${title} の公式サイトを開く (↗)`,
    openWebsiteAria: (title) => `${title} のサイトを新しいタブで開く`,
    paidBadge: "有料",
    paidBadgeFull: "有料 / 商用",
    paidTooltip: "有料・商用製品",
    freeBadge: "無料",
    freeBadgeFull: "無料",
    freeTooltip: "無料で利用可能",
    githubStarsTooltip: (stars, updated) =>
      `GitHub: ${stars.toLocaleString()} スター${
        updated
          ? ` · 最終更新: ${updated.monthYear} (${updated.relativeLabel}${updated.isStale ? "・長期未更新" : ""})`
          : ""
      }`,
    updatedBadge: (monthYear, relativeLabel) =>
      `更新 ${monthYear} (${relativeLabel})`,
    prevItem: "前の項目 (←)",
    nextItem: "次の項目 (→)",
    copyLink: "リンクをコピー",
    copied: "コピーしました",
    copiedExclaim: "リンクをコピーしました！",
    copyShareLink: (slug) => `共有リンクをコピー (#${slug})`,
    descriptionHeading: "概要",
    licenseHeading: "ライセンス：",
    linksHeading: "関連リンク・プラットフォーム：",
    close: "閉じる",
    stackTitle: "保存した Blender スタック",
    stackEmpty:
      "まだ保存された項目がありません。各カードのブックマークアイコンをクリックして追加できます。",
    clearAll: "すべて削除",
    copyMarkdown: "Markdown でコピー",
    copiedMarkdown: "Markdown をコピーしました",
    months: EN_MONTHS,
    formatMonthYear: (year, month) => `${year}年${month}月`,
    formatFullDate: (year, month, day) => `${year}年${month}月${day}日`,
    relThisWeek: "今週",
    relWeeksAgo: (n) => `${n}週間前`,
    relMonthsAgo: (n) => `${n}か月前`,
    relYearsAgo: (n) => `${n}年前`,
    licenseShort: {
      gpl: { label: "GPL", tooltip: "GNU GPL — 無料・オープンソース" },
      mit: { label: "MIT", tooltip: "MIT ライセンス — 緩やかなオープンソース" },
      zero: {
        label: "CC0",
        tooltip: "CC0 パブリックドメイン（クレジット表記不要で商用可）",
      },
      cc: { label: "CC", tooltip: "クリエイティブ・コモンズ・ライセンス" },
      by: {
        label: "CC-BY",
        tooltip: "CC-BY 表示 — クレジット表記で利用可能",
      },
      nc: { label: "CC-NC", tooltip: "CC-NC 非営利" },
    },
    licenseLong: {
      gpl: "GPL — GNU 一般公衆利用許諾契約書（無料・オープンソース）",
      mit: "MIT — MIT オープンソースライセンス",
      zero: "CC0 — クリエイティブ・コモンズ ゼロ（パブリックドメイン）",
      cc: "CC — クリエイティブ・コモンズ・ライセンス",
      by: "CC-BY — クリエイティブ・コモンズ 表示",
      nc: "CC-NC — クリエイティブ・コモンズ 非営利",
    },
    mediaLabels: {
      video: "▷ 動画",
      playlist: "☰ 再生リスト",
      channel: "☷ チャンネル",
      doc: "🧾 ドキュメント",
      course: "📦 コース",
    },
    seoDefaultHeading: "Awesome Blender ディレクトリ",
    seoDefaultSubtitle:
      "厳選された Blender アドオン、AI・MCP ツール、3D アセット、HDRI、スタンドアロンソフト、チュートリアル、コミュニティ一覧。",
    seoDefaultTitle: (total, siteName) =>
      `${siteName} — ${total} 件の厳選 Blender アドオン・AI/MCP・3D リソース集`,
    seoSearchHeading: (q) => `「${q}」の検索結果`,
    seoSearchSubtitle: (q, count) =>
      `Awesome Blender で「${q}」に一致するリソースが ${count} 件見つかりました。`,
    seoSearchTitle: (q, siteName) => `検索: ${q} — ${siteName}`,
    seoCategorySubtitle: (secName, catName, sgName) =>
      `${secName}の「${sgName ? `${catName} / ${sgName}` : catName}」カテゴリの厳選 Blender ツール＆リソース。`,
    seoCategoryTitle: (heading, count, secName, siteName) =>
      `${heading} (${count}) — ${secName} | ${siteName}`,
    seoSectionSubtitle: (sectionId, secName) => {
      if (sectionId === "ai-mcp") {
        return "Blender 向け AI、MCP サーバー、エージェント、生成 3D、ベンチマークの厳選ツール集。";
      }
      if (sectionId === "tutorials") {
        return "Blender 入門ガイド、動画チュートリアル、再生リスト、公式ドキュメント、講座の厳選集。";
      }
      if (sectionId === "social") {
        return "Blender コミュニティ、YouTube チャンネル、技術ブログ、コンテスト、作品ギャラリー。";
      }
      return `ライセンス・配布元・価格で絞り込める厳選 Blender ${secName} 一覧。`;
    },
    seoSectionTitle: (secName, count, siteName) =>
      `Blender ${secName} (${count}) — ${siteName}`,
  },
  es: {
    all: "Todo",
    allCategories: "Todas las categorías",
    saved: "Guardados",
    savedTooltip: "Ver y exportar tus elementos guardados",
    rssTooltip: "Feed RSS — Suscribirse a nuevas incorporaciones",
    githubTooltip: (stars) =>
      `Repositorio en GitHub (agmmnn/awesome-blender${stars !== null ? ` · ★ ${stars.toLocaleString()}` : ""})`,
    languageAria: "Idioma",
    searchPlaceholder:
      "Buscar add-ons, IA y MCP, recursos 3D, herramientas o repos de GitHub...",
    pricingAll: "Todos los precios",
    pricingFree: "Solo gratis",
    pricingPaid: "De pago",
    sourcesAll: "Todas las fuentes",
    openSource: "Código abierto",
    licensesAll: "Todas las licencias",
    reset: "Restablecer",
    resetAll: "Restablecer filtros",
    showingCount: (count) => ({
      prefix: "Mostrando ",
      suffix: count === 1 ? " elemento" : " elementos",
    }),
    chipFree: "Solo gratis",
    chipPaid: "De pago",
    chipNew: "✨ Nuevo",
    sortAdded: "Orden: Más recientes",
    sortCurated: "Orden: Curado",
    sortStars: "Orden: Más estrellas",
    sortUpdated: "Orden: Actualizados",
    sortExtensions: "Orden: Extensions primero",
    sortFree: "Orden: Open Source y gratis",
    sortName: "Orden: Nombre (A–Z)",
    showMore: (remaining) => `Mostrar más (${remaining} restantes)`,
    emptyTitle: "No se encontraron resultados",
    emptySubtitle:
      "Prueba ajustar los filtros o buscar con una palabra clave más general.",
    footerTagline:
      "Add-ons descargables, recursos 3D y herramientas independientes seleccionadas.",
    footerRecent: "Recientes",
    newBadge: "✨ Nuevo",
    addedOn: (date) => `Añadido al directorio el ${date}`,
    addedShort: (date) => `Añadido ${date}`,
    extTooltip: "Extensión oficial de Blender (extensions.blender.org)",
    extAria: "Abrir en Blender Extensions",
    saveToStack: "Guardar en mi lista",
    savedInStack: "Guardado (clic para quitar)",
    removeFromSaved: "Quitar de guardados",
    openWebsite: "Abrir sitio web",
    openWebsiteShort: "Abrir sitio (↗)",
    openWebsiteFor: (title) => `Abrir el sitio web de ${title} (↗)`,
    openWebsiteAria: (title) => `Abrir ${title} en una nueva pestaña`,
    paidBadge: "De pago",
    paidBadgeFull: "De pago / Comercial",
    paidTooltip: "Producto comercial de pago",
    freeBadge: "Gratis",
    freeBadgeFull: "Gratis",
    freeTooltip: "Uso gratuito",
    githubStarsTooltip: (stars, updated) =>
      `${stars.toLocaleString()} ★ en GitHub${
        updated
          ? ` · Última actualización: ${updated.monthYear} (${updated.relativeLabel}${updated.isStale ? " — inactivo por más de 18 meses" : ""})`
          : ""
      }`,
    updatedBadge: (monthYear, relativeLabel) =>
      `Actualizado ${monthYear} (${relativeLabel})`,
    prevItem: "Elemento anterior (←)",
    nextItem: "Siguiente elemento (→)",
    copyLink: "Copiar enlace",
    copied: "¡Copiado!",
    copiedExclaim: "¡Enlace copiado!",
    copyShareLink: (slug) => `Copiar enlace para compartir (#${slug})`,
    descriptionHeading: "Descripción",
    licenseHeading: "Licencia:",
    linksHeading: "Enlaces y plataformas:",
    close: "Cerrar",
    stackTitle: "Lista guardada de Blender",
    stackEmpty:
      "Aún no hay elementos guardados. Haz clic en el marcador de cualquier tarjeta para armar tu lista personal.",
    clearAll: "Borrar todo",
    copyMarkdown: "Copiar como Markdown",
    copiedMarkdown: "Markdown copiado",
    months: ES_MONTHS,
    formatMonthYear: (year, _month, monthName) => `${monthName} ${year}`,
    formatFullDate: (year, _month, day, monthName) =>
      `${day} ${monthName} ${year}`,
    relThisWeek: "esta semana",
    relWeeksAgo: (n) => `hace ${n} sem`,
    relMonthsAgo: (n) => `hace ${n} m`,
    relYearsAgo: (n) => `hace ${n} a`,
    licenseShort: {
      gpl: { label: "GPL", tooltip: "GNU GPL — Software libre y abierto" },
      mit: { label: "MIT", tooltip: "Licencia MIT — Código abierto permisivo" },
      zero: {
        label: "CC0",
        tooltip: "Creative Commons Zero — Dominio público (sin atribución)",
      },
      cc: { label: "CC", tooltip: "Licencia Creative Commons" },
      by: {
        label: "CC-BY",
        tooltip: "Creative Commons Atribución — Gratis con crédito",
      },
      nc: { label: "CC-NC", tooltip: "Creative Commons No Comercial" },
    },
    licenseLong: {
      gpl: "GPL — GNU General Public License (Libre y Open Source)",
      mit: "MIT — Licencia Open Source permisiva",
      zero: "CC0 — Creative Commons Zero (Dominio público)",
      cc: "CC — Licencia Creative Commons",
      by: "CC-BY — Creative Commons Atribución",
      nc: "CC-NC — Creative Commons No Comercial",
    },
    mediaLabels: {
      video: "▷ Video",
      playlist: "☰ Lista",
      channel: "☷ Canal",
      doc: "🧾 Docs",
      course: "📦 Curso",
    },
    seoDefaultHeading: "Directorio Awesome Blender",
    seoDefaultSubtitle:
      "Directorio curado de add-ons de Blender, herramientas de IA y MCP, recursos 3D, HDRIs, software independiente, tutoriales y comunidades.",
    seoDefaultTitle: (total, siteName) =>
      `${siteName} — ${total} Add-ons de Blender, IA/MCP y Recursos 3D`,
    seoSearchHeading: (q) => `Resultados para «${q}»`,
    seoSearchSubtitle: (q, count) =>
      `Se encontraron ${count} add-ons, recursos o herramientas de Blender para «${q}».`,
    seoSearchTitle: (q, siteName) => `Buscar «${q}» — ${siteName}`,
    seoCategorySubtitle: (secName, catName, sgName) =>
      `Herramientas y recursos de Blender seleccionados en ${sgName ? `${sgName} (${catName})` : catName} (${secName}).`,
    seoCategoryTitle: (heading, count, secName, siteName) =>
      `${heading} (${count}) — ${secName} | ${siteName}`,
    seoSectionSubtitle: (sectionId, secName) => {
      if (sectionId === "ai-mcp") {
        return "Herramientas curadas de IA, servidores MCP, agentes, 3D generativo y benchmarks para Blender.";
      }
      if (sectionId === "tutorials") {
        return "Guías iniciales, videotutoriales, listas de reproducción, documentación oficial y cursos de Blender.";
      }
      if (sectionId === "social") {
        return "Comunidades de Blender, canales de YouTube, blogs técnicos, retos y galerías de arte 3D.";
      }
      return `Selección curada de ${secName.toLowerCase()} para Blender con filtros por licencia, plataforma y precio.`;
    },
    seoSectionTitle: (secName, count, siteName) =>
      `Blender ${secName} (${count}) — ${siteName}`,
  },
  fr: {
    all: "Tout",
    allCategories: "Toutes les catégories",
    saved: "Favoris",
    savedTooltip: "Afficher et exporter vos ressources enregistrées",
    rssTooltip: "Flux RSS — S'abonner aux nouveaux ajouts",
    githubTooltip: (stars) =>
      `Dépôt GitHub (agmmnn/awesome-blender${stars !== null ? ` · ★ ${stars.toLocaleString()}` : ""})`,
    languageAria: "Langue",
    searchPlaceholder:
      "Rechercher add-ons, IA & MCP, ressources 3D, logiciels ou dépôts GitHub...",
    pricingAll: "Tous les tarifs",
    pricingFree: "Gratuit uniquement",
    pricingPaid: "Payant",
    sourcesAll: "Toutes les sources",
    openSource: "Open Source",
    licensesAll: "Toutes les licences",
    reset: "Réinitialiser",
    resetAll: "Réinitialiser les filtres",
    showingCount: (count) => ({
      prefix: "",
      suffix: count === 1 ? " élément affiché" : " éléments affichés",
    }),
    chipFree: "Gratuit",
    chipPaid: "Payant",
    chipNew: "✨ Nouveau",
    sortAdded: "Tri : Récents",
    sortCurated: "Tri : Sélection",
    sortStars: "Tri : Étoiles GitHub",
    sortUpdated: "Tri : Mis à jour",
    sortExtensions: "Tri : Extensions d'abord",
    sortFree: "Tri : Open Source & gratuit",
    sortName: "Tri : Nom (A–Z)",
    showMore: (remaining) => `Afficher plus (${remaining} restants)`,
    emptyTitle: "Aucun résultat trouvé",
    emptySubtitle:
      "Essayez d'ajuster vos filtres ou d'utiliser un mot-clé plus général.",
    footerTagline:
      "Sélection d'add-ons téléchargeables, ressources 3D et outils indépendants.",
    footerRecent: "Récents",
    newBadge: "✨ Nouveau",
    addedOn: (date) => `Ajouté au répertoire le ${date}`,
    addedShort: (date) => `Ajouté ${date}`,
    extTooltip: "Extension officielle Blender (extensions.blender.org)",
    extAria: "Ouvrir sur Blender Extensions",
    saveToStack: "Enregistrer dans la sélection",
    savedInStack: "Enregistré (cliquer pour retirer)",
    removeFromSaved: "Retirer des favoris",
    openWebsite: "Ouvrir le site",
    openWebsiteShort: "Ouvrir le site (↗)",
    openWebsiteFor: (title) => `Ouvrir le site web de ${title} (↗)`,
    openWebsiteAria: (title) => `Ouvrir ${title} dans un nouvel onglet`,
    paidBadge: "Payant",
    paidBadgeFull: "Payant / Commercial",
    paidTooltip: "Produit commercial payant",
    freeBadge: "Gratuit",
    freeBadgeFull: "Gratuit",
    freeTooltip: "Utilisation gratuite",
    githubStarsTooltip: (stars, updated) =>
      `${stars.toLocaleString()} ★ sur GitHub${
        updated
          ? ` · Mis à jour : ${updated.monthYear} (${updated.relativeLabel}${updated.isStale ? " — inactif depuis 18+ mois" : ""})`
          : ""
      }`,
    updatedBadge: (monthYear, relativeLabel) =>
      `MàJ ${monthYear} (${relativeLabel})`,
    prevItem: "Élément précédent (←)",
    nextItem: "Élément suivant (→)",
    copyLink: "Copier le lien",
    copied: "Copié !",
    copiedExclaim: "Lien copié !",
    copyShareLink: (slug) => `Copier le lien de partage (#${slug})`,
    descriptionHeading: "Description",
    licenseHeading: "Licence :",
    linksHeading: "Liens et plateformes :",
    close: "Fermer",
    stackTitle: "Sélection Blender enregistrée",
    stackEmpty:
      "Aucun élément enregistré. Cliquez sur le signet d'une carte pour créer votre sélection personnelle.",
    clearAll: "Tout effacer",
    copyMarkdown: "Copier en Markdown",
    copiedMarkdown: "Markdown copié",
    months: FR_MONTHS,
    formatMonthYear: (year, _month, monthName) => `${monthName} ${year}`,
    formatFullDate: (year, _month, day, monthName) =>
      `${day} ${monthName} ${year}`,
    relThisWeek: "cette semaine",
    relWeeksAgo: (n) => `il y a ${n} sem.`,
    relMonthsAgo: (n) => `il y a ${n} mois`,
    relYearsAgo: (n) => `il y a ${n} an${n > 1 ? "s" : ""}`,
    licenseShort: {
      gpl: { label: "GPL", tooltip: "GNU GPL — Libre et Open Source" },
      mit: { label: "MIT", tooltip: "Licence MIT — Open Source permissive" },
      zero: {
        label: "CC0",
        tooltip: "Creative Commons Zero — Domaine public (sans attribution)",
      },
      cc: { label: "CC", tooltip: "Licence Creative Commons" },
      by: {
        label: "CC-BY",
        tooltip: "Creative Commons Attribution — Gratuit avec crédit",
      },
      nc: { label: "CC-NC", tooltip: "Creative Commons Pas d'Utilisation Commerciale" },
    },
    licenseLong: {
      gpl: "GPL — GNU General Public License (Libre & Open Source)",
      mit: "MIT — Licence Open Source permissive",
      zero: "CC0 — Creative Commons Zero (Domaine public)",
      cc: "CC — Licence Creative Commons",
      by: "CC-BY — Creative Commons Attribution",
      nc: "CC-NC — Creative Commons Pas d'Utilisation Commerciale",
    },
    mediaLabels: {
      video: "▷ Vidéo",
      playlist: "☰ Playlist",
      channel: "☷ Chaîne",
      doc: "🧾 Docs",
      course: "📦 Cours",
    },
    seoDefaultHeading: "Répertoire Awesome Blender",
    seoDefaultSubtitle:
      "Répertoire sélectionné d'add-ons Blender, outils IA et MCP, ressources 3D, HDRI, logiciels indépendants, tutoriels et communautés.",
    seoDefaultTitle: (total, siteName) =>
      `${siteName} — ${total} Add-ons Blender, Outils IA/MCP & Ressources 3D`,
    seoSearchHeading: (q) => `Résultats pour « ${q} »`,
    seoSearchSubtitle: (q, count) =>
      `${count} add-ons, ressources ou outils Blender trouvés pour « ${q} ».`,
    seoSearchTitle: (q, siteName) => `Recherche « ${q} » — ${siteName}`,
    seoCategorySubtitle: (secName, catName, sgName) =>
      `Outils et ressources Blender sélectionnés dans ${sgName ? `${sgName} (${catName})` : catName} (${secName}).`,
    seoCategoryTitle: (heading, count, secName, siteName) =>
      `${heading} (${count}) — ${secName} | ${siteName}`,
    seoSectionSubtitle: (sectionId, secName) => {
      if (sectionId === "ai-mcp") {
        return "Sélection d'outils IA, serveurs MCP, agents, 3D générative et benchmarks pour Blender.";
      }
      if (sectionId === "tutorials") {
        return "Guides de démarrage, tutoriels vidéo, playlists, documentation officielle et cours Blender.";
      }
      if (sectionId === "social") {
        return "Communautés Blender, chaînes YouTube, blogs techniques, défis et galeries d'œuvres 3D.";
      }
      return `Sélection de ${secName.toLowerCase()} Blender filtrables par licence, plateforme et tarif.`;
    },
    seoSectionTitle: (secName, count, siteName) =>
      `Blender ${secName} (${count}) — ${siteName}`,
  },
  tr: {
    all: "Tümü",
    allCategories: "Tüm Kategoriler",
    saved: "Kaydedilenler",
    savedTooltip: "Kaydettiğin araç ve kaynakları görüntüle ve dışa aktar",
    rssTooltip: "RSS Akışı — Yeni eklenenlere abone ol",
    githubTooltip: (stars) =>
      `GitHub Deposu (agmmnn/awesome-blender${stars !== null ? ` · ★ ${stars.toLocaleString()}` : ""})`,
    languageAria: "Dil",
    searchPlaceholder:
      "Eklenti, AI & MCP, 3D varlık, bağımsız araç veya GitHub reposu ara...",
    pricingAll: "Tüm Fiyatlar",
    pricingFree: "Sadece Ücretsiz",
    pricingPaid: "Ücretli",
    sourcesAll: "Tüm Kaynaklar",
    openSource: "Açık Kaynak",
    licensesAll: "Tüm Lisanslar",
    reset: "Sıfırla",
    resetAll: "Filtreleri sıfırla",
    showingCount: () => ({ prefix: "", suffix: " öğe gösteriliyor" }),
    chipFree: "Ücretsiz",
    chipPaid: "Ücretli",
    chipNew: "✨ Yeni",
    sortAdded: "Sırala: Son Eklenenler",
    sortCurated: "Sırala: Önerilen",
    sortStars: "Sırala: En Çok Yıldız",
    sortUpdated: "Sırala: Son Güncellenen",
    sortExtensions: "Sırala: Extensions Önce",
    sortFree: "Sırala: Açık Kaynak & Ücretsiz",
    sortName: "Sırala: Ad (A–Z)",
    showMore: (remaining) => `Daha fazla göster (${remaining} kaldı)`,
    emptyTitle: "Eşleşen sonuç bulunamadı",
    emptySubtitle:
      "Filtreleri temizlemeyi veya daha genel bir anahtar kelimeyle aramayı dene.",
    footerTagline:
      "Özenle seçilmiş indirilebilir Blender eklentileri, 3D varlıklar ve bağımsız araçlar.",
    footerRecent: "Son Eklenenler",
    newBadge: "✨ Yeni",
    addedOn: (date) => `${date} tarihinde eklendi`,
    addedShort: (date) => `${date} eklendi`,
    extTooltip: "Resmi Blender Extensions Platformu (extensions.blender.org)",
    extAria: "Blender Extensions üzerinde aç",
    saveToStack: "Listeye Kaydet",
    savedInStack: "Listede (kaldırmak için tıkla)",
    removeFromSaved: "Kaydedilenlerden çıkar",
    openWebsite: "Siteyi Aç",
    openWebsiteShort: "Siteyi aç (↗)",
    openWebsiteFor: (title) => `${title} sitesini aç (↗)`,
    openWebsiteAria: (title) => `${title} sitesini yeni sekmede aç`,
    paidBadge: "Ücretli",
    paidBadgeFull: "Ücretli / Ticari",
    paidTooltip: "Ücretli / Ticari ürün",
    freeBadge: "Ücretsiz",
    freeBadgeFull: "Ücretsiz",
    freeTooltip: "Ücretsiz kullanım",
    githubStarsTooltip: (stars, updated) =>
      `${stars.toLocaleString()} GitHub yıldızı${
        updated
          ? ` · Son güncelleme: ${updated.monthYear} (${updated.relativeLabel}${updated.isStale ? " — 18+ aydır güncellenmedi" : ""})`
          : ""
      }`,
    updatedBadge: (monthYear, relativeLabel) =>
      `Güncellendi: ${monthYear} (${relativeLabel})`,
    prevItem: "Önceki öğe (←)",
    nextItem: "Sonraki öğe (→)",
    copyLink: "Bağlantıyı Kopyala",
    copied: "Kopyalandı!",
    copiedExclaim: "Bağlantı kopyalandı!",
    copyShareLink: (slug) => `Paylaşım bağlantısını kopyala (#${slug})`,
    descriptionHeading: "Açıklama",
    licenseHeading: "Lisans:",
    linksHeading: "Bağlantılar ve Platformlar:",
    close: "Kapat",
    stackTitle: "Kaydedilen Blender Listesi",
    stackEmpty:
      "Henüz kaydedilen öğe yok. Kendi Blender araç setini oluşturmak için kartlardaki yer imi simgesine tıkla.",
    clearAll: "Tümünü temizle",
    copyMarkdown: "Markdown Olarak Kopyala",
    copiedMarkdown: "Markdown Kopyalandı",
    months: TR_MONTHS,
    formatMonthYear: (year, _month, monthName) => `${monthName} ${year}`,
    formatFullDate: (year, _month, day, monthName) =>
      `${day} ${monthName} ${year}`,
    relThisWeek: "bu hafta",
    relWeeksAgo: (n) => `${n} hf önce`,
    relMonthsAgo: (n) => `${n} ay önce`,
    relYearsAgo: (n) => `${n} yıl önce`,
    licenseShort: {
      gpl: { label: "GPL", tooltip: "GNU GPL — Özgür ve Açık Kaynak" },
      mit: { label: "MIT", tooltip: "MIT Lisansı — İzin verici Açık Kaynak" },
      zero: {
        label: "CC0",
        tooltip: "Creative Commons Zero — Kamu Malı (Atıf gerekmez)",
      },
      cc: { label: "CC", tooltip: "Creative Commons Lisansı" },
      by: {
        label: "CC-BY",
        tooltip: "Creative Commons Atıf — Kaynak belirterek ücretsiz",
      },
      nc: { label: "CC-NC", tooltip: "Creative Commons Ticari Olmayan" },
    },
    licenseLong: {
      gpl: "GPL — GNU Genel Kamu Lisansı (Ücretsiz ve Açık Kaynak)",
      mit: "MIT — İzin Verici Açık Kaynak Lisansı",
      zero: "CC0 — Creative Commons Zero (Kamu Malı)",
      cc: "CC — Creative Commons Lisansı",
      by: "CC-BY — Creative Commons Atıf",
      nc: "CC-NC — Creative Commons Ticari Olmayan",
    },
    mediaLabels: {
      video: "▷ Video",
      playlist: "☰ Oynatma Listesi",
      channel: "☷ Kanal",
      doc: "🧾 Doküman",
      course: "📦 Kurs",
    },
    seoDefaultHeading: "Awesome Blender Dizini",
    seoDefaultSubtitle:
      "Özenle seçilmiş Blender eklentileri, AI ve MCP araçları, 3D varlıklar, HDRI'lar, bağımsız yazılımlar, eğitimler ve topluluklar.",
    seoDefaultTitle: (total, siteName) =>
      `${siteName} — ${total} Ücretsiz ve Açık Kaynak Blender Eklentisi, 3D Varlık & MCP`,
    seoSearchHeading: (q) => `“${q}” için arama sonuçları`,
    seoSearchSubtitle: (q, count) =>
      `Awesome Blender dizininde “${q}” ile eşleşen ${count} Blender eklentisi veya kaynağı bulundu.`,
    seoSearchTitle: (q, siteName) => `Arama: “${q}” — ${siteName}`,
    seoCategorySubtitle: (secName, catName, sgName) =>
      `${secName} içindeki ${sgName ? `${sgName} (${catName})` : catName} için ücretsiz ve açık kaynak Blender araçları.`,
    seoCategoryTitle: (heading, count, secName, siteName) =>
      `${count} Blender ${heading} (${secName}) — Ücretsiz & Açık Kaynak | ${siteName}`,
    seoSectionSubtitle: (sectionId, secName) => {
      if (sectionId === "ai-mcp") {
        return "Blender için seçkin yapay zekâ, MCP sunucuları, ajanlar, üretken 3D ve kıyaslama araçları.";
      }
      if (sectionId === "tutorials") {
        return "Blender başlangıç rehberleri, video eğitimler, oynatma listeleri, resmi dokümantasyon ve kurslar.";
      }
      if (sectionId === "social") {
        return "Blender toplulukları, YouTube kanalları, teknik bloglar, yarışmalar ve 3D sanat vitrinleri.";
      }
      return `Lisans, platform ve fiyata göre filtrelenebilir seçkin Blender ${secName.toLowerCase()} koleksiyonu.`;
    },
    seoSectionTitle: (secName, count, siteName) =>
      `Blender ${secName} (${count}) — ${siteName}`,
  },
};

export function getCopy(lang: Locale): UiCopy {
  return UI_COPY[lang] ?? UI_COPY.en;
}

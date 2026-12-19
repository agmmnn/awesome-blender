import type { Locale } from "@/lib/i18n";

export interface LandingCopy {
    heroEyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    heroSearchPlaceholder: string;
    newThisWeekLabel: (count: number) => string;
    resourcesCount: (count: number) => string;
    categoriesCount: (count: number) => string;
    mcpBadgeLabel: string;
    filtersTitle: string;
    filtersButton: string;
    categoriesTitle: string;
    topCategoriesTitle: string;
    pricingTitle: string;
    sourcesTitle: string;
    licensesTitle: string;
    installTitle: string;
    engineTitle: string;
    agentTitle: string;
    blenderTitle: string;
    anyOption: string;
    newArrivals: string;
    closeFilters: string;
    sourceExtensions: string;
    discoveryTitle: string;
    lensJustAdded: string;
    lensTrending: string;
    lensRecentlyUpdated: string;
    lensHiddenGems: string;
    sortTrending: string;
    sortHiddenGems: string;
    collectionsTitle: string;
    collectionOpenSource: string;
    collectionAi: string;
    collectionModelling: string;
    collectionLearn: string;
    relatedHeading: string;
    relatedSubtitle: string;
    newTag: string;
    updatedLabel: (relative: string) => string;
}

const LANDING_COPY: Record<Locale, LandingCopy> = {
    en: {
        heroEyebrow: "The curated Blender resource index",
        heroTitle: "A hand-picked directory for Blender creators.",
        heroSubtitle:
            "Find add-ons, AI tools, 3D assets, tutorials and communities — then narrow them by price, source and license.",
        heroSearchPlaceholder: "Press / to search…",
        newThisWeekLabel: (count) => `${count} new this week`,
        resourcesCount: (count) => `${count} resources`,
        categoriesCount: (count) => `${count} categories`,
        mcpBadgeLabel: "AI agents",
        filtersTitle: "Refine",
        filtersButton: "Filters",
        categoriesTitle: "Category",
        topCategoriesTitle: "Popular categories",
        pricingTitle: "Pricing",
        sourcesTitle: "Source",
        licensesTitle: "License",
        installTitle: "Install from",
        engineTitle: "Game engine",
        agentTitle: "Agent-ready",
        blenderTitle: "Works with Blender",
        anyOption: "Any",
        newArrivals: "New arrivals",
        closeFilters: "Show results",
        sourceExtensions: "Blender Extensions",
        discoveryTitle: "Discover",
        lensJustAdded: "Newest",
        lensTrending: "Trending",
        lensRecentlyUpdated: "Recently updated",
        lensHiddenGems: "Hidden gems",
        sortTrending: "Sort: Trending",
        sortHiddenGems: "Sort: Hidden gems",
        collectionsTitle: "Curated collections",
        collectionOpenSource: "Open-source essentials",
        collectionAi: "AI & MCP toolbox",
        collectionModelling: "Start modelling",
        collectionLearn: "Learn Blender",
        relatedHeading: "More like this",
        relatedSubtitle: "From the same category",
        newTag: "New",
        updatedLabel: (relative) => `updated ${relative}`,
    },
    zh: {
        heroEyebrow: "精选 Blender 资源索引",
        heroTitle: "为 Blender 创作者精心挑选的资源目录。",
        heroSubtitle:
            "发现插件、AI 工具、3D 资产、教程与社区，并按价格、来源和许可证精细筛选。",
        heroSearchPlaceholder: "按 / 搜索工具、资产…",
        newThisWeekLabel: (count) => `本周新增 ${count} 个`,
        resourcesCount: (count) => `${count} 个资源`,
        categoriesCount: (count) => `${count} 个分类`,
        mcpBadgeLabel: "AI 代理",
        filtersTitle: "筛选",
        filtersButton: "筛选",
        categoriesTitle: "分类",
        topCategoriesTitle: "热门分类",
        pricingTitle: "价格",
        sourcesTitle: "来源",
        licensesTitle: "许可证",
        installTitle: "安装方式",
        engineTitle: "游戏引擎",
        agentTitle: "适配 AI 代理",
        blenderTitle: "兼容 Blender 版本",
        anyOption: "不限",
        newArrivals: "新上架",
        closeFilters: "查看结果",
        sourceExtensions: "Blender 扩展",
        discoveryTitle: "发现",
        lensJustAdded: "最新上架",
        lensTrending: "热门趋势",
        lensRecentlyUpdated: "最近更新",
        lensHiddenGems: "沧海遗珠",
        sortTrending: "排序：热门趋势",
        sortHiddenGems: "排序：沧海遗珠",
        collectionsTitle: "精选合集",
        collectionOpenSource: "开源必备",
        collectionAi: "AI 与 MCP 工具箱",
        collectionModelling: "开始建模",
        collectionLearn: "学习 Blender",
        relatedHeading: "相似资源",
        relatedSubtitle: "来自同一分类",
        newTag: "新上架",
        updatedLabel: (relative) => `更新于${relative}`,
    },
    ru: {
        heroEyebrow: "Кураторский индекс ресурсов для Blender",
        heroTitle: "Отобранный вручную каталог для творцов Blender.",
        heroSubtitle:
            "Находите аддоны, AI-инструменты, 3D-ассеты, туториалы и сообщества — и уточняйте подборку по цене, источнику и лицензии.",
        heroSearchPlaceholder: "Нажмите / для поиска…",
        newThisWeekLabel: (count) => `+${count} новых на этой неделе`,
        resourcesCount: (count) => `Ресурсов: ${count}`,
        categoriesCount: (count) => `Категорий: ${count}`,
        mcpBadgeLabel: "ИИ-агенты",
        filtersTitle: "Уточнить",
        filtersButton: "Фильтры",
        categoriesTitle: "Категория",
        topCategoriesTitle: "Популярные категории",
        pricingTitle: "Цена",
        sourcesTitle: "Источник",
        licensesTitle: "Лицензия",
        installTitle: "Установка",
        engineTitle: "Игровой движок",
        agentTitle: "Для AI-агентов",
        blenderTitle: "Работает с Blender",
        anyOption: "Любой",
        newArrivals: "Новинки",
        closeFilters: "Показать результаты",
        sourceExtensions: "Blender Extensions",
        discoveryTitle: "Обзор",
        lensJustAdded: "Новые поступления",
        lensTrending: "В тренде",
        lensRecentlyUpdated: "Недавно обновлённые",
        lensHiddenGems: "Скрытые жемчужины",
        sortTrending: "Сортировка: В тренде",
        sortHiddenGems: "Сортировка: Скрытые жемчужины",
        collectionsTitle: "Кураторские подборки",
        collectionOpenSource: "Open-source классика",
        collectionAi: "AI и MCP",
        collectionModelling: "Начать моделировать",
        collectionLearn: "Изучить Blender",
        relatedHeading: "Похожие ресурсы",
        relatedSubtitle: "Из той же категории",
        newTag: "Новинка",
        updatedLabel: (relative) => `обновлено ${relative}`,
    },
    ja: {
        heroEyebrow: "Blender クリエイターのための厳選リソース索引",
        heroTitle: "Blender クリエイターのための、手で選んだディレクトリ。",
        heroSubtitle:
            "アドオン、AI ツール、3D アセット、チュートリアル、コミュニティを見つけて、価格・配布元・ライセンスで絞り込めます。",
        heroSearchPlaceholder: "/ を押して検索…",
        newThisWeekLabel: (count) => `今週の新着 ${count} 件`,
        resourcesCount: (count) => `${count} 件のリソース`,
        categoriesCount: (count) => `${count} カテゴリー`,
        mcpBadgeLabel: "AIエージェント",
        filtersTitle: "絞り込み",
        filtersButton: "フィルター",
        categoriesTitle: "カテゴリー",
        topCategoriesTitle: "人気のカテゴリー",
        pricingTitle: "料金",
        sourcesTitle: "配布元",
        licensesTitle: "ライセンス",
        installTitle: "インストール方法",
        engineTitle: "ゲームエンジン",
        agentTitle: "AIエージェント対応",
        blenderTitle: "対応 Blender",
        anyOption: "すべて",
        newArrivals: "新着",
        closeFilters: "結果を表示",
        sourceExtensions: "Blender Extensions",
        discoveryTitle: "見つける",
        lensJustAdded: "新着順",
        lensTrending: "話題のもの",
        lensRecentlyUpdated: "最近更新されたもの",
        lensHiddenGems: "隠れた名品",
        sortTrending: "並び順：話題のもの",
        sortHiddenGems: "並び順：隠れた名品",
        collectionsTitle: "キュレーションコレクション",
        collectionOpenSource: "オープンソースの定番",
        collectionAi: "AI & MCP ツールボックス",
        collectionModelling: "モデリングを始める",
        collectionLearn: "Blender を学ぶ",
        relatedHeading: "似ているリソース",
        relatedSubtitle: "同じカテゴリーから",
        newTag: "新着",
        updatedLabel: (relative) => `${relative}に更新`,
    },
    es: {
        heroEyebrow: "El índice de recursos de Blender, seleccionado a mano",
        heroTitle: "Un directorio selecto para creadores de Blender.",
        heroSubtitle:
            "Encuentra complementos, herramientas de IA, recursos 3D, tutoriales y comunidades, y acótalos por precio, fuente y licencia.",
        heroSearchPlaceholder: "Pulsa / para buscar…",
        newThisWeekLabel: (count) => `${count} novedades esta semana`,
        resourcesCount: (count) => `${count} recursos`,
        categoriesCount: (count) => `${count} categorías`,
        mcpBadgeLabel: "Agentes IA",
        filtersTitle: "Filtrar",
        filtersButton: "Filtros",
        categoriesTitle: "Categoría",
        topCategoriesTitle: "Categorías populares",
        pricingTitle: "Precio",
        sourcesTitle: "Fuente",
        licensesTitle: "Licencia",
        installTitle: "Instalación",
        engineTitle: "Motor de juego",
        agentTitle: "Listo para agentes",
        blenderTitle: "Compatible con Blender",
        anyOption: "Cualquiera",
        newArrivals: "Novedades",
        closeFilters: "Ver resultados",
        sourceExtensions: "Blender Extensions",
        discoveryTitle: "Descubre",
        lensJustAdded: "Recién añadidos",
        lensTrending: "Tendencias",
        lensRecentlyUpdated: "Actualizados recientemente",
        lensHiddenGems: "Joyas ocultas",
        sortTrending: "Orden: Tendencias",
        sortHiddenGems: "Orden: Joyas ocultas",
        collectionsTitle: "Colecciones seleccionadas",
        collectionOpenSource: "Esenciales open source",
        collectionAi: "Caja de herramientas AI & MCP",
        collectionModelling: "Empieza a modelar",
        collectionLearn: "Aprende Blender",
        relatedHeading: "Recursos similares",
        relatedSubtitle: "De la misma categoría",
        newTag: "Nuevo",
        updatedLabel: (relative) => `actualizado ${relative}`,
    },
    fr: {
        heroEyebrow: "L’index des ressources Blender, sélectionnées à la main",
        heroTitle:
            "Un répertoire choisi sur mesure pour les créateurs Blender.",
        heroSubtitle:
            "Trouvez des add-ons, des outils IA, des ressources 3D, des tutoriels et des communautés — puis affinez par prix, source et licence.",
        heroSearchPlaceholder: "Appuyez sur / pour rechercher…",
        newThisWeekLabel: (count) => `${count} nouveautés cette semaine`,
        resourcesCount: (count) => `${count} ressources`,
        categoriesCount: (count) => `${count} catégories`,
        mcpBadgeLabel: "Agents IA",
        filtersTitle: "Affiner",
        filtersButton: "Filtres",
        categoriesTitle: "Catégorie",
        topCategoriesTitle: "Catégories populaires",
        pricingTitle: "Prix",
        sourcesTitle: "Source",
        licensesTitle: "Licence",
        installTitle: "Installation",
        engineTitle: "Moteur de jeu",
        agentTitle: "Prêt pour les agents",
        blenderTitle: "Compatible Blender",
        anyOption: "Tous",
        newArrivals: "Nouveautés",
        closeFilters: "Voir les résultats",
        sourceExtensions: "Blender Extensions",
        discoveryTitle: "À découvrir",
        lensJustAdded: "Derniers ajouts",
        lensTrending: "Tendances",
        lensRecentlyUpdated: "Mis à jour récemment",
        lensHiddenGems: "Pépites cachées",
        sortTrending: "Tri : Tendances",
        sortHiddenGems: "Tri : Pépites cachées",
        collectionsTitle: "Collections choisies",
        collectionOpenSource: "Essentiels open source",
        collectionAi: "Boîte à outils AI & MCP",
        collectionModelling: "Se lancer en modélisation",
        collectionLearn: "Apprendre Blender",
        relatedHeading: "Ressources similaires",
        relatedSubtitle: "Dans la même catégorie",
        newTag: "Nouveau",
        updatedLabel: (relative) => `mis à jour ${relative}`,
    },
    tr: {
        heroEyebrow: "Blender kaynaklarının özenle seçilmiş dizini",
        heroTitle: "Blender yaratıcıları için elden geçmiş bir rehber.",
        heroSubtitle:
            "Eklentileri, AI araçlarını, 3D varlıkları, eğitimleri ve toplulukları keşfedin; fiyat, kaynak ve lisansa göre daraltın.",
        heroSearchPlaceholder: "/ ile ara…",
        newThisWeekLabel: (count) => `Bu hafta ${count} yeni`,
        resourcesCount: (count) => `${count} kaynak`,
        categoriesCount: (count) => `${count} kategori`,
        mcpBadgeLabel: "AI ajanları",
        filtersTitle: "Daralt",
        filtersButton: "Filtreler",
        categoriesTitle: "Kategori",
        topCategoriesTitle: "Popüler kategoriler",
        pricingTitle: "Fiyat",
        sourcesTitle: "Kaynak",
        licensesTitle: "Lisans",
        installTitle: "Kurulum",
        engineTitle: "Oyun motoru",
        agentTitle: "Ajan uyumlu",
        blenderTitle: "Blender uyumu",
        anyOption: "Hepsi",
        newArrivals: "Yeni gelenler",
        closeFilters: "Sonuçları göster",
        sourceExtensions: "Blender Extensions",
        discoveryTitle: "Keşfet",
        lensJustAdded: "Yeni eklenenler",
        lensTrending: "Öne çıkanlar",
        lensRecentlyUpdated: "Yakında güncellenenler",
        lensHiddenGems: "Gizli cevherler",
        sortTrending: "Sırala: Öne çıkanlar",
        sortHiddenGems: "Sırala: Gizli cevherler",
        collectionsTitle: "Seçkiler",
        collectionOpenSource: "Açık kaynak klasikleri",
        collectionAi: "AI & MCP araç kutusu",
        collectionModelling: "Modellemeye başla",
        collectionLearn: "Blender öğren",
        relatedHeading: "Benzer kaynaklar",
        relatedSubtitle: "Aynı kategoriden",
        newTag: "Yeni",
        updatedLabel: (relative) => `${relative} güncellendi`,
    },
};

export function getLandingCopy(lang: Locale): LandingCopy {
    return LANDING_COPY[lang] ?? LANDING_COPY.en;
}

export type PersonaId = "modelers" | "animators" | "gamedevs" | "ai";

export const PERSONA_IDS: PersonaId[] = [
    "modelers",
    "animators",
    "gamedevs",
    "ai",
];

export interface PersonaCopy {
    id: PersonaId;
    label: string;
    prefix: string;
    punctuation: string;
}

const PERSONA_COPY: Record<Locale, Omit<PersonaCopy, "id">[]> = {
    en: [
        { label: "modelers", prefix: "A hand-picked directory for Blender", punctuation: "." },
        { label: "animators", prefix: "A hand-picked directory for Blender", punctuation: "." },
        { label: "game devs", prefix: "A hand-picked directory for Blender", punctuation: "." },
        { label: "AI tinkerers", prefix: "A hand-picked directory for Blender", punctuation: "." },
    ],
    zh: [
        { label: "建模师", prefix: "为 Blender 精心挑选的资源目录：", punctuation: "。" },
        { label: "动画师", prefix: "为 Blender 精心挑选的资源目录：", punctuation: "。" },
        { label: "游戏开发者", prefix: "为 Blender 精心挑选的资源目录：", punctuation: "。" },
        { label: "AI 探索者", prefix: "为 Blender 精心挑选的资源目录：", punctuation: "。" },
    ],
    ru: [
        { label: "моделлеры", prefix: "Отобранный вручную каталог для Blender —", punctuation: "." },
        { label: "аниматоры", prefix: "Отобранный вручную каталог для Blender —", punctuation: "." },
        { label: "гейм-дизайнеры", prefix: "Отобранный вручную каталог для Blender —", punctuation: "." },
        { label: "AI-энтузиасты", prefix: "Отобранный вручную каталог для Blender —", punctuation: "." },
    ],
    ja: [
        { label: "モデラー", prefix: "Blender クリエイターのための厳選ディレクトリ —", punctuation: "。" },
        { label: "アニメーター", prefix: "Blender クリエイターのための厳選ディレクトリ —", punctuation: "。" },
        { label: "ゲーム開発者", prefix: "Blender クリエイターのための厳選ディレクトリ —", punctuation: "。" },
        { label: "AI ビルダー", prefix: "Blender クリエイターのための厳選ディレクトリ —", punctuation: "。" },
    ],
    es: [
        { label: "modeladores", prefix: "Un directorio selecto para Blender:", punctuation: "." },
        { label: "animadores", prefix: "Un directorio selecto para Blender:", punctuation: "." },
        { label: "desarrolladores de juegos", prefix: "Un directorio selecto para Blender:", punctuation: "." },
        { label: "entusiastas de la IA", prefix: "Un directorio selecto para Blender:", punctuation: "." },
    ],
    fr: [
        { label: "modeleurs", prefix: "Un répertoire sélectionné pour Blender :", punctuation: "." },
        { label: "animateurs", prefix: "Un répertoire sélectionné pour Blender :", punctuation: "." },
        { label: "développeurs de jeux", prefix: "Un répertoire sélectionné pour Blender :", punctuation: "." },
        { label: "explorateurs IA", prefix: "Un répertoire sélectionné pour Blender :", punctuation: "." },
    ],
    tr: [
        { label: "modelleme sanatçıları", prefix: "Blender için özenle seçilmiş rehber:", punctuation: "." },
        { label: "animatörler", prefix: "Blender için özenle seçilmiş rehber:", punctuation: "." },
        { label: "oyun geliştiriciler", prefix: "Blender için özenle seçilmiş rehber:", punctuation: "." },
        { label: "yapay zeka meraklıları", prefix: "Blender için özenle seçilmiş rehber:", punctuation: "." },
    ],
};

export function getPersonaCopy(lang: Locale): PersonaCopy[] {
    return PERSONA_IDS.map((id, index) => ({
        id,
        ...PERSONA_COPY[lang][index],
    }));
}

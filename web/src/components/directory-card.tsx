import * as React from "react";
import { ArrowUpRight, Blocks, Bookmark, Star } from "lucide-react";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import {
    getItemCategoryTitle,
    getItemDescription,
    getItemSubgroupTitle,
    getItemTitle,
    type DirectoryItem,
    type Locale,
    type LocaleBundle,
} from "@/lib/catalog";
import { getCopy } from "@/lib/i18n";
import { getLandingCopy } from "@/lib/landing-copy";
import { cn } from "@/lib/utils";

export function formatCompactStars(stars: number): string {
    if (stars >= 1000) {
        const k = stars / 1000;
        return `${k.toFixed(1).replace(/\.0$/, "")}k`;
    }
    return String(stars);
}

function escapeRegExp(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function highlightMatches(text: string, query: string): React.ReactNode {
    const terms = Array.from(
        new Set(
            query
                .trim()
                .split(/\s+/)
                .map((term) => term.trim())
                .filter(Boolean)
        )
    ).sort((a, b) => b.length - a.length);
    if (terms.length === 0) return text;
    const pattern = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
    return text.split(pattern).map((part, index) =>
        index % 2 === 1 ? (
            <mark key={index} className="search-hit">
                {part}
            </mark>
        ) : (
            <React.Fragment key={index}>{part}</React.Fragment>
        )
    );
}

function flyBookmarkToSaved(button: HTMLButtonElement) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const target = document.getElementById("saved-counter");
    if (!target || typeof button.animate !== "function") return;
    const from = button.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const ghost = document.createElement("span");
    ghost.className = "bookmark-flight";
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.left = `${from.left + from.width / 2 - 9}px`;
    ghost.style.top = `${from.top + from.height / 2 - 9}px`;
    const svg = button.querySelector("svg");
    if (svg) {
        ghost.appendChild(svg.cloneNode(true));
    } else {
        ghost.textContent = "★";
    }
    document.body.appendChild(ghost);
    const cleanup = () => ghost.remove();
    try {
        const animation = ghost.animate(
            [
                { opacity: 1, transform: "translate(0, 0) scale(1) rotate(0deg)" },
                {
                    opacity: 1,
                    transform: `translate(${dx * 0.38}px, ${dy * 0.24 - 42}px) scale(1.22) rotate(-14deg)`,
                    offset: 0.38,
                },
                {
                    opacity: 0.12,
                    transform: `translate(${dx}px, ${dy}px) scale(0.28) rotate(18deg)`,
                },
            ],
            {
                duration: 540,
                easing: "cubic-bezier(0.32, 0.72, 0, 1)",
                fill: "forwards",
            }
        );
        animation.finished.catch(() => {}).finally(cleanup);
    } catch {
        cleanup();
    }
    window.setTimeout(cleanup, 900);
}

export interface UpdatedDateInfo {
    shortLabel: string;
    monthYear: string;
    relativeLabel: string;
    isStale: boolean;
}

export function formatUpdatedInfo(
    isoDate: string | null,
    lang: Locale
): UpdatedDateInfo | null {
    if (!isoDate) return null;
    const parts = isoDate.split("-").map(Number);
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
        return null;
    }
    const [year, month, day = 1] = parts;
    const dateMs = Date.UTC(year, month - 1, day);
    const nowMs = Date.now();
    const diffDays = Math.max(0, Math.floor((nowMs - dateMs) / 86_400_000));
    const diffMonths = Math.floor(diffDays / 30.44);
    const diffYears = Math.floor(diffDays / 365.25);

    const copy = getCopy(lang);
    const monthName = copy.months[month - 1] ?? String(month);
    const monthYear = copy.formatMonthYear(year, month, monthName);

    let relativeLabel: string;
    if (diffDays < 7) {
        relativeLabel = copy.relThisWeek;
    } else if (diffDays < 31) {
        relativeLabel = copy.relWeeksAgo(Math.max(1, Math.floor(diffDays / 7)));
    } else if (diffMonths < 12) {
        relativeLabel = copy.relMonthsAgo(Math.max(1, diffMonths));
    } else {
        relativeLabel = copy.relYearsAgo(Math.max(1, diffYears));
    }

    const shortLabel = diffMonths < 12 ? relativeLabel : monthYear;
    const isStale = diffDays > 540;
    return { shortLabel, monthYear, relativeLabel, isStale };
}

export function formatAddedDate(
    isoDate: string | null,
    lang: Locale
): string | null {
    if (!isoDate) return null;
    const parts = isoDate.split("-").map(Number);
    if (parts.length < 3 || parts.some(Number.isNaN)) return isoDate;
    const [year, month, day] = parts;
    const copy = getCopy(lang);
    const monthName = copy.months[month - 1] ?? String(month);
    return copy.formatFullDate(year, month, day, monthName);
}

interface DirectoryCardProps {
    item: DirectoryItem;
    lang: Locale;
    localeBundle: LocaleBundle | null;
    isStarred: boolean;
    highlightQuery?: string;
    activeCategory?: string;
    onToggleStar: (id: string) => void;
    onOpenDetail: (item: DirectoryItem) => void;
    onSelectCategory?: (
        sectionId: DirectoryItem["sectionId"],
        categorySlug: string,
        subgroupId?: string | null
    ) => void;
}

export const DirectoryCard = React.memo(function DirectoryCard({
    item,
    lang,
    localeBundle,
    isStarred,
    highlightQuery = "",
    activeCategory,
    onToggleStar,
    onOpenDetail,
    onSelectCategory,
}: DirectoryCardProps) {
    const [avatarError, setAvatarError] = React.useState(false);
    const [previewError, setPreviewError] = React.useState(false);
    const copy = getCopy(lang);
    const landing = getLandingCopy(lang);

    const title = getItemTitle(item, localeBundle);
    const description = getItemDescription(item, localeBundle);
    const categoryName = getItemCategoryTitle(item, localeBundle);
    const subgroupName = getItemSubgroupTitle(item, localeBundle);
    const isCategoryAlreadyActive =
        Boolean(activeCategory) &&
        activeCategory !== "all" &&
        activeCategory === item.categorySlug;

    const fullCategoryLabel = subgroupName
        ? `${categoryName} · ${subgroupName}`
        : categoryName;

    const displayCategoryLabel =
        isCategoryAlreadyActive && subgroupName ? subgroupName : categoryName;

    const githubUrl = item.githubRepo
        ? `https://github.com/${item.githubRepo}`
        : null;
    const extensionLink =
        item.secondaryLinks.find((l) =>
            l.url.includes("extensions.blender.org")
        )?.url ??
        (item.url?.includes("extensions.blender.org") ? item.url : null);
    const showAvatar = Boolean(item.avatarUrl) && !avatarError;
    const showPreview = Boolean(item.previewImageUrl) && !previewError;
    const updatedInfo = formatUpdatedInfo(item.githubPushedAt, lang);
    const addedLabel = item.addedAt
        ? formatAddedDate(item.addedAt, lang)
        : null;

    const stopCardOpen = (e: React.SyntheticEvent) => {
        e.stopPropagation();
    };

    const openFromKeyboard = (e: React.KeyboardEvent<HTMLElement>) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenDetail(item);
        }
    };

    const handleBookmarkClick = (event: React.MouseEvent<HTMLButtonElement>) => {
        const wasSaved = isStarred;
        onToggleStar(item.id);
        if (!wasSaved) flyBookmarkToSaved(event.currentTarget);
    };

    const handleTilt = (event: React.PointerEvent<HTMLElement>) => {
        if (event.pointerType === "touch") return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const element = event.currentTarget;
        const rect = element.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        element.style.setProperty("--tilt-x", `${(-y * 4.2).toFixed(2)}deg`);
        element.style.setProperty("--tilt-y", `${(x * 4.8).toFixed(2)}deg`);
        element.style.setProperty("--tilt-glare-x", `${(x * 100 + 50).toFixed(0)}%`);
        element.style.setProperty("--tilt-glare-y", `${(y * 100 + 50).toFixed(0)}%`);
    };

    const resetTilt = (event: React.PointerEvent<HTMLElement>) => {
        const element = event.currentTarget;
        element.style.setProperty("--tilt-x", "0deg");
        element.style.setProperty("--tilt-y", "0deg");
    };

    const facts: React.ReactNode[] = [
        <span
            key="price"
            className={cn(
                "meta-fact-price font-medium",
                item.isPaid ? "meta-price-paid" : "meta-price-free"
            )}
            title={item.isPaid ? copy.paidTooltip : copy.freeTooltip}
        >
            {item.isPaid ? copy.paidBadge : copy.freeBadge}
        </span>,
    ];

    item.licenses.forEach((lic) => {
        const info = copy.licenseShort[lic];
        facts.push(
            <span
                key={`license-${lic}`}
                title={info ? info.tooltip : lic.toUpperCase()}
            >
                {info ? info.label : lic.toUpperCase()}
            </span>
        );
    });

    if (item.githubStars !== null && githubUrl) {
        facts.push(
            <a
                key="stars"
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={stopCardOpen}
                onKeyDown={stopCardOpen}
                title={copy.githubStarsTooltip(item.githubStars, updatedInfo)}
                className="meta-stars inline-flex shrink-0 items-center gap-1 transition-colors hover:text-foreground"
            >
                <Star
                    className="size-2.5 fill-current"
                    aria-hidden="true"
                />
                <span className="tabular-nums">
                    {formatCompactStars(item.githubStars)}
                </span>
            </a>
        );
    }

    if (updatedInfo) {
        facts.push(
            <span
                key="updated"
                title={copy.updatedBadge(
                    updatedInfo.monthYear,
                    updatedInfo.relativeLabel
                )}
                className={cn(
                    "meta-updated truncate",
                    updatedInfo.isStale && "opacity-60"
                )}
            >
                {landing.updatedLabel(updatedInfo.shortLabel)}
            </span>
        );
    }

    return (
        <article
            role="button"
            tabIndex={0}
            onClick={() => onOpenDetail(item)}
            onKeyDown={openFromKeyboard}
            onPointerMove={handleTilt}
            onPointerLeave={resetTilt}
            aria-label={`${title} — ${fullCategoryLabel}`}
            className="resource-card group relative flex cursor-pointer flex-col self-start p-4 text-left text-card-foreground"
        >
            {item.isNew && (
                <span
                    className="new-corner-badge"
                    title={addedLabel ? copy.addedOn(addedLabel) : landing.newTag}
                >
                    {landing.newTag}
                </span>
            )}
            <div className="flex items-start gap-3">
                {showAvatar ? (
                    <img
                        src={item.avatarUrl!}
                        alt=""
                        width={48}
                        height={48}
                        loading="lazy"
                        decoding="async"
                        onError={() => setAvatarError(true)}
                        className={cn(
                            "resource-logo size-12 shrink-0 object-contain",
                            item.avatarUrl?.startsWith("https://github.com/")
                                ? "rounded-[9px]"
                                : "rounded-none"
                        )}
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className="resource-logo grid size-12 shrink-0 place-items-center rounded-[10px] bg-muted font-editorial text-[24px] font-semibold leading-none text-primary"
                    >
                        {title.trim().charAt(0).toUpperCase() || "•"}
                    </span>
                )}

                <div className="min-w-0 flex-1">
                    {onSelectCategory ? (
                        <button
                            type="button"
                            title={fullCategoryLabel}
                            onClick={(e) => {
                                e.stopPropagation();
                                onSelectCategory(
                                    item.sectionId,
                                    item.categorySlug,
                                    item.subgroupId
                                );
                            }}
                            className="block max-w-full cursor-pointer truncate text-left text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-primary"
                        >
                            {displayCategoryLabel}
                        </button>
                    ) : (
                        <span className="block max-w-full truncate text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                            {displayCategoryLabel}
                        </span>
                    )}

                    <h3 className="mt-0.5 line-clamp-2 text-[16px] font-semibold leading-[1.3] tracking-[-0.012em] text-foreground">
                        {highlightMatches(title, highlightQuery)}
                    </h3>
                    {item.domainLabel && (
                        <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                            {item.domainLabel}
                        </p>
                    )}
                </div>

                <div
                    className="relative -mr-1 -mt-1 flex shrink-0 items-center gap-0.5"
                    onClick={stopCardOpen}
                    onKeyDown={stopCardOpen}
                >
                    {extensionLink && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <a
                                    href={extensionLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Blender Extension"
                                    aria-label={copy.extAria}
                                    className="pressable grid size-8 place-items-center rounded-lg text-primary transition-colors hover:bg-primary/10"
                                >
                                    <Blocks className="size-[15px]" />
                                </a>
                            </TooltipTrigger>
                            <TooltipContent>Blender Extension</TooltipContent>
                        </Tooltip>
                    )}

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                onClick={handleBookmarkClick}
                                aria-pressed={isStarred}
                                title={
                                    isStarred
                                        ? copy.savedInStack
                                        : copy.saveToStack
                                }
                                aria-label={
                                    isStarred
                                        ? copy.removeFromSaved
                                        : copy.saveToStack
                                }
                                className={cn(
                                    "pressable grid size-8 cursor-pointer place-items-center rounded-lg transition-colors",
                                    isStarred
                                        ? "bg-primary/12 text-primary"
                                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                )}
                            >
                                <Bookmark
                                    className={cn(
                                        "size-4",
                                        isStarred && "fill-current"
                                    )}
                                />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent>
                            {isStarred ? copy.savedInStack : copy.saveToStack}
                        </TooltipContent>
                    </Tooltip>
                </div>
            </div>

            {showPreview && (
                <div className="resource-card__preview mt-3.5">
                    <img
                        src={item.previewImageUrl!}
                        alt={title}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        onError={() => setPreviewError(true)}
                    />
                </div>
            )}

            {description && (
                <p className="resource-card__description mt-3 line-clamp-2 text-[13px] leading-[1.6] text-foreground/72">
                    {highlightMatches(description, highlightQuery)}
                </p>
            )}

            <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
                <div className="meta-facts flex min-w-0 flex-1 items-center gap-x-1.5 overflow-hidden whitespace-nowrap text-[11px] leading-5 text-muted-foreground">
                    {facts.map((fact, index) => (
                        <React.Fragment key={index}>
                            {index > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="shrink-0 text-border"
                                >
                                    ·
                                </span>
                            )}
                            {fact}
                        </React.Fragment>
                    ))}
                </div>

                <Tooltip>
                    <TooltipTrigger asChild>
                        <a
                            href={item.url ?? "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={stopCardOpen}
                            onKeyDown={stopCardOpen}
                            title={copy.openWebsiteFor(title)}
                            aria-label={copy.openWebsiteAria(title)}
                            className="resource-open -mb-0.5 -mr-0.5 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:text-primary"
                        >
                            <ArrowUpRight className="size-[17px]" />
                        </a>
                    </TooltipTrigger>
                    <TooltipContent>{copy.openWebsiteShort}</TooltipContent>
                </Tooltip>
            </div>
        </article>
    );
});

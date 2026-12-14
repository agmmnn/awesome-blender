import * as React from "react";
import { ArrowUpRight, Blocks, Bookmark, Star } from "lucide-react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";

export function formatCompactStars(stars: number): string {
  if (stars >= 1000) {
    const k = stars / 1000;
    return `${k.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(stars);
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

  return {
    shortLabel,
    monthYear,
    relativeLabel,
    isStale,
  };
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
  activeCategory,
  onToggleStar,
  onOpenDetail,
  onSelectCategory,
}: DirectoryCardProps) {
  const [avatarError, setAvatarError] = React.useState(false);
  const [previewError, setPreviewError] = React.useState(false);
  const copy = getCopy(lang);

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
    isCategoryAlreadyActive && subgroupName
      ? subgroupName
      : item.categoryEmoji
        ? `${item.categoryEmoji} ${fullCategoryLabel}`
        : fullCategoryLabel;

  const githubUrl = item.githubRepo
    ? `https://github.com/${item.githubRepo}`
    : null;
  const extensionLink =
    item.secondaryLinks.find((l) => l.url.includes("extensions.blender.org"))
      ?.url ??
    (item.url?.includes("extensions.blender.org") ? item.url : null);
  const mediaLabel = item.mediaType ? copy.mediaLabels[item.mediaType] : null;
  const showAvatar = Boolean(item.avatarUrl) && !avatarError;
  const showPreview = Boolean(item.previewImageUrl) && !previewError;
  const updatedInfo = formatUpdatedInfo(item.githubPushedAt, lang);
  const addedLabel = item.addedAt ? formatAddedDate(item.addedAt, lang) : null;

  return (
    <Card
      as="article"
      role="button"
      tabIndex={0}
      onClick={() => onOpenDetail(item)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenDetail(item);
        }
      }}
      className="directory-card group h-full cursor-pointer"
    >
      <CardHeader>
        <div className="flex items-center gap-3 min-w-0">
          {/* App Avatar / Favicon */}
          <div className="relative size-9 shrink-0 rounded-lg border border-border/80 bg-muted/45 flex items-center justify-center shadow-2xs">
            {showAvatar ? (
              <img
                src={item.avatarUrl!}
                alt=""
                width={24}
                height={24}
                loading="lazy"
                decoding="async"
                onError={() => setAvatarError(true)}
                className="size-6 rounded-sm object-contain"
              />
            ) : (
              <span className="text-base leading-none select-none">
                {item.categoryEmoji || "📦"}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <CardTitle as="h2" className="text-[15px] leading-snug">
              <span className="block truncate font-semibold text-foreground group-hover:text-primary transition-colors">
                {title}
              </span>
            </CardTitle>
            {item.domainLabel && (
              <p className="truncate text-[11px] text-muted-foreground mt-0.5">
                {item.domainLabel}
              </p>
            )}
          </div>
        </div>

        {/* Action bar */}
        <CardAction onClick={(e) => e.stopPropagation()}>
          {extensionLink && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  asChild
                  variant="ghost"
                  size="icon-sm"
                  className="text-orange-500/85 hover:text-orange-500"
                >
                  <a
                    href={extensionLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={copy.extTooltip}
                    aria-label={copy.extAria}
                  >
                    <Blocks className="size-3.5" />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{copy.extTooltip}</TooltipContent>
            </Tooltip>
          )}

          {githubUrl && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  asChild
                  variant="ghost"
                  size="icon-sm"
                  className="text-foreground/75 hover:text-foreground"
                >
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`GitHub: ${item.githubRepo}`}
                    aria-label={`GitHub repository: ${item.githubRepo}`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="size-3.5"
                      aria-hidden="true"
                    >
                      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                    </svg>
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{`GitHub: ${item.githubRepo}`}</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onToggleStar(item.id)}
                aria-pressed={isStarred}
                title={isStarred ? copy.savedInStack : copy.saveToStack}
                aria-label={isStarred ? copy.removeFromSaved : copy.saveToStack}
                className={cn(
                  "text-foreground/75 hover:text-foreground",
                  isStarred && "text-foreground"
                )}
              >
                <Bookmark
                  className={cn("size-3.5", isStarred && "fill-current")}
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isStarred ? copy.savedInStack : copy.saveToStack}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                asChild
                variant="ghost"
                size="icon-sm"
                className="text-foreground/75 hover:text-foreground"
              >
                <a
                  href={item.url ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={copy.openWebsiteFor(title)}
                  aria-label={copy.openWebsiteAria(title)}
                >
                  <ArrowUpRight className="size-4" />
                </a>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{copy.openWebsiteShort}</TooltipContent>
          </Tooltip>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-2.5">
        {showPreview && (
          <div className="relative h-32 w-full overflow-hidden rounded-lg border border-border/60 bg-muted/35">
            <img
              src={item.previewImageUrl!}
              alt={title}
              loading="lazy"
              decoding="async"
              onError={() => setPreviewError(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </div>
        )}
        <CardDescription className="line-clamp-3 text-[13px] leading-relaxed">
          {description}
        </CardDescription>
      </CardContent>

      <CardFooter>
        <div className="w-full min-w-0">
          <Badge
            asChild={Boolean(onSelectCategory)}
            variant="secondary"
            className={cn(
              "max-w-full min-w-0 justify-start px-2 py-0.5 text-[11px] font-medium",
              onSelectCategory &&
                "hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
            )}
          >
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
              >
                <span className="truncate block max-w-full">
                  {displayCategoryLabel}
                </span>
              </button>
            ) : (
              <span className="truncate block max-w-full">
                {displayCategoryLabel}
              </span>
            )}
          </Badge>
        </div>

        <div className="flex items-center justify-between gap-1.5 flex-wrap w-full">
          <div className="flex items-center gap-1.5 flex-wrap">
            {item.isNew && (
              <Badge
                variant="outline"
                title={addedLabel ? copy.addedOn(addedLabel) : undefined}
                className="text-[11px] px-1.5 py-0 font-medium border-violet-500/35 bg-violet-500/10 text-violet-600 dark:text-violet-400 cursor-help"
              >
                {copy.newBadge}
              </Badge>
            )}

            {mediaLabel && (
              <Badge
                variant="outline"
                className="text-[11px] px-1.5 py-0 font-normal border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400"
              >
                {mediaLabel}
              </Badge>
            )}

            {item.licenses.map((lic) => {
              const info = copy.licenseShort[lic];
              return (
                <Badge
                  key={lic}
                  variant="outline"
                  title={info ? info.tooltip : lic.toUpperCase()}
                  className="text-[11px] px-1.5 py-0 font-medium border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 cursor-help"
                >
                  {info ? info.label : lic.toUpperCase()}
                </Badge>
              );
            })}

            {item.githubStars !== null && githubUrl && (
              <Badge
                asChild
                variant="outline"
                className="text-[11px] px-1.5 py-0 font-normal text-foreground/80 hover:bg-accent transition-colors cursor-pointer gap-1"
              >
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title={copy.githubStarsTooltip(item.githubStars, updatedInfo)}
                >
                  <Star className="size-2.5 fill-amber-400 text-amber-400 shrink-0" />
                  <span>{formatCompactStars(item.githubStars)}</span>
                  {updatedInfo && (
                    <span
                      className={cn(
                        "text-muted-foreground",
                        updatedInfo.isStale && "opacity-50"
                      )}
                    >
                      · {updatedInfo.shortLabel}
                    </span>
                  )}
                </a>
              </Badge>
            )}
          </div>

          <Badge
            variant="outline"
            title={item.isPaid ? copy.paidTooltip : copy.freeTooltip}
            className={cn(
              "text-[11px] px-1.5 py-0 cursor-help ml-auto font-normal",
              item.isPaid
                ? "border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                : "text-foreground/75"
            )}
          >
            {item.isPaid ? copy.paidBadge : copy.freeBadge}
          </Badge>
        </div>
      </CardFooter>
    </Card>
  );
});

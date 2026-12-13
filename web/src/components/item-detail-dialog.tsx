import * as React from "react";
import {
  ArrowUpRight,
  Blocks,
  Bookmark,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FolderOpen,
  Link2,
  Scale,
  Star,
  X,
} from "lucide-react";
import {
  formatAddedDate,
  formatUpdatedInfo,
} from "@/components/directory-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getItemCategoryTitle,
  getItemDescription,
  getItemSecondaryLinkLabel,
  getItemSectionTitle,
  getItemSubgroupTitle,
  getItemTitle,
  type DirectoryItem,
  type Locale,
  type LocaleBundle,
} from "@/lib/catalog";
import { getCopy } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface ItemDetailDialogProps {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  item: DirectoryItem | null;
  lang: Locale;
  localeBundle: LocaleBundle | null;
  isStarred: boolean;
  currentIndex?: number;
  totalCount?: number;
  onPrev?: () => void;
  onNext?: () => void;
  onClose?: () => void;
  onToggleStar: (id: string) => void;
  onSelectCategory: (
    sectionId: DirectoryItem["sectionId"],
    categorySlug: string,
    subgroupId?: string | null
  ) => void;
}

export function ItemDetailDialog({
  dialogRef,
  item,
  lang,
  localeBundle,
  isStarred,
  currentIndex,
  totalCount,
  onPrev,
  onNext,
  onClose,
  onToggleStar,
  onSelectCategory,
}: ItemDetailDialogProps) {
  const [copied, setCopied] = React.useState(false);
  const copy = getCopy(lang);

  React.useEffect(() => {
    setCopied(false);
  }, [item?.id]);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (item && dialog && !dialog.open) {
      dialog.showModal();
      dialog.focus();
    }
  }, [dialogRef, item]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const dialog = dialogRef.current;
      if (!dialog || !dialog.open) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft" && onPrev) {
        e.preventDefault();
        dialog.focus();
        onPrev();
      } else if (e.key === "ArrowRight" && onNext) {
        e.preventDefault();
        dialog.focus();
        onNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialogRef, onPrev, onNext]);

  const handleCopyLink = React.useCallback(() => {
    if (!item || typeof window === "undefined") return;
    const shareUrl = `${window.location.origin}${window.location.pathname}${window.location.search}#${item.slug}`;
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [item]);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent, el: HTMLDialogElement) => {
      const r = el.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e, dialog);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e, dialog)) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [dialogRef]);

  const title = item ? getItemTitle(item, localeBundle) : "";
  const description = item ? getItemDescription(item, localeBundle) : "";
  const sectionName = item ? getItemSectionTitle(item, localeBundle) : "";
  const categoryName = item ? getItemCategoryTitle(item, localeBundle) : "";
  const subgroupName = item ? getItemSubgroupTitle(item, localeBundle) : null;

  const githubUrl = item?.githubRepo
    ? `https://github.com/${item.githubRepo}`
    : null;
  const extensionLink = item
    ? item.secondaryLinks.find((l) =>
        l.url.includes("extensions.blender.org")
      )?.url ??
      (item.url?.includes("extensions.blender.org") ? item.url : null)
    : null;
  const updatedInfo = item
    ? formatUpdatedInfo(item.githubPushedAt, lang)
    : null;
  const addedLabel = item?.addedAt ? formatAddedDate(item.addedAt, lang) : null;
  const hasPrev =
    typeof currentIndex === "number" && currentIndex > 0 && Boolean(onPrev);
  const hasNext =
    typeof currentIndex === "number" &&
    typeof totalCount === "number" &&
    currentIndex < totalCount - 1 &&
    Boolean(onNext);

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      closedby="any"
      onClose={onClose}
      aria-labelledby="item-detail-title"
      className="m-auto w-[min(600px,92vw)] max-h-[85vh] rounded-xl border border-border bg-card text-card-foreground p-0 shadow-2xl outline-none open:flex open:flex-col"
    >
      {item && (
        <>
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                {item.categoryEmoji && (
                  <span className="text-lg leading-none select-none">
                    {item.categoryEmoji}
                  </span>
                )}
                <h2
                  id="item-detail-title"
                  className="text-lg font-semibold tracking-tight text-foreground"
                >
                  {title}
                </h2>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[11px]",
                    item.isPaid
                      ? "border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      : "text-foreground/75"
                  )}
                >
                  {item.isPaid ? copy.paidBadgeFull : copy.freeBadgeFull}
                </Badge>
                {item.githubStars !== null && (
                  <Badge
                    variant="outline"
                    className="text-[11px] gap-1 font-normal"
                  >
                    <Star className="size-3 fill-amber-400 text-amber-400" />
                    <span>{item.githubStars.toLocaleString()}</span>
                  </Badge>
                )}
                {updatedInfo && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[11px] gap-1 font-normal text-muted-foreground",
                      updatedInfo.isStale && "opacity-55"
                    )}
                  >
                    <Calendar className="size-3" />
                    <span>
                      {copy.updatedBadge(
                        updatedInfo.monthYear,
                        updatedInfo.relativeLabel
                      )}
                    </span>
                  </Badge>
                )}
                {addedLabel && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[11px] font-normal",
                      item.isNew
                        ? "border-violet-500/35 bg-violet-500/10 text-violet-600 dark:text-violet-400"
                        : "text-muted-foreground"
                    )}
                  >
                    {copy.addedShort(addedLabel)}
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
                <FolderOpen className="size-3.5 shrink-0" />
                <span>{sectionName}</span>
                <span>/</span>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory(item.sectionId, item.categorySlug, null);
                    dialogRef.current?.close();
                  }}
                  className="hover:text-foreground hover:underline underline-offset-4 cursor-pointer outline-none focus-visible:underline"
                >
                  {categoryName}
                </button>
                {subgroupName && (
                  <>
                    <span>/</span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory(
                          item.sectionId,
                          item.categorySlug,
                          item.subgroupId
                        );
                        dialogRef.current?.close();
                      }}
                      className="hover:text-foreground hover:underline underline-offset-4 cursor-pointer outline-none focus-visible:underline"
                    >
                      {subgroupName}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {(onPrev || onNext) && (
                <div className="inline-flex items-center rounded-md border border-input bg-background mr-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={!hasPrev}
                    onClick={onPrev}
                    title={copy.prevItem}
                    aria-label={copy.prevItem}
                    className="size-7 rounded-r-none"
                  >
                    <ChevronLeft className="size-3.5" />
                  </Button>
                  {typeof currentIndex === "number" &&
                    typeof totalCount === "number" && (
                      <span className="px-1.5 text-[11px] text-muted-foreground tabular-nums select-none">
                        {currentIndex + 1}/{totalCount}
                      </span>
                    )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={!hasNext}
                    onClick={onNext}
                    title={copy.nextItem}
                    aria-label={copy.nextItem}
                    className="size-7 rounded-l-none"
                  >
                    <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={handleCopyLink}
                title={
                  copied ? copy.copiedExclaim : copy.copyShareLink(item.slug)
                }
                aria-label={copy.copyLink}
              >
                {copied ? (
                  <Check className="size-3.5 text-emerald-500" />
                ) : (
                  <Link2 className="size-3.5" />
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => onToggleStar(item.id)}
                aria-pressed={isStarred}
                title={isStarred ? copy.removeFromSaved : copy.saveToStack}
                aria-label={isStarred ? copy.removeFromSaved : copy.saveToStack}
              >
                <Bookmark
                  className={cn("size-3.5", isStarred && "fill-current")}
                />
              </Button>

              <form method="dialog">
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={copy.close}
                  autoFocus
                >
                  <X className="size-4" />
                </Button>
              </form>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {item.previewImageUrl && (
              <div className="overflow-hidden rounded-lg border border-border/70 bg-muted/35">
                <img
                  src={item.previewImageUrl}
                  alt={title}
                  loading="lazy"
                  className="max-h-52 w-full object-cover"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {copy.descriptionHeading}
              </h3>
              <p className="text-sm leading-relaxed text-foreground">
                {description}
              </p>
            </div>

            {(item.licenses.length > 0 ||
              extensionLink ||
              githubUrl ||
              item.secondaryLinks.length > 0) && (
              <div className="space-y-2.5 pt-2 border-t border-border/70">
                {item.licenses.length > 0 && (
                  <div className="flex items-start gap-2 text-xs">
                    <Scale className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="font-medium text-foreground">
                        {copy.licenseHeading}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {item.licenses.map((lic) => (
                          <Badge key={lic} variant="outline" className="text-xs">
                            {copy.licenseLong[lic] ?? lic.toUpperCase()}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    {copy.linksHeading}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {extensionLink && (
                      <Button asChild variant="outline" size="xs">
                        <a
                          href={extensionLink}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Blocks className="size-3.5" />
                          <span>Blender Extensions Platform</span>
                          <ExternalLink className="size-3 opacity-60" />
                        </a>
                      </Button>
                    )}

                    {githubUrl && (
                      <Button asChild variant="outline" size="xs">
                        <a
                          href={githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="size-3.5"
                            aria-hidden="true"
                          >
                            <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                          </svg>
                          <span>{item.githubRepo}</span>
                          <ExternalLink className="size-3 opacity-60" />
                        </a>
                      </Button>
                    )}

                    {item.secondaryLinks.map((l, idx) => {
                      if (l.url === extensionLink || l.url === githubUrl) {
                        return null;
                      }
                      return (
                        <Button
                          key={`${l.url}-${idx}`}
                          asChild
                          variant="outline"
                          size="xs"
                        >
                          <a
                            href={l.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <span>
                              {getItemSecondaryLinkLabel(
                                item,
                                idx,
                                localeBundle
                              )}
                            </span>
                            <ExternalLink className="size-3 opacity-60" />
                          </a>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/30 px-5 py-3.5 flex-wrap">
            <div className="flex items-center gap-2">
              <form method="dialog">
                <Button type="submit" variant="outline" size="sm">
                  {copy.close}
                </Button>
              </form>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
              >
                {copied ? (
                  <>
                    <Check className="size-3.5 text-emerald-500" />
                    <span>{copy.copied}</span>
                  </>
                ) : (
                  <>
                    <Link2 className="size-3.5" />
                    <span>{copy.copyLink}</span>
                  </>
                )}
              </Button>
            </div>

            {item.url && (
              <Button asChild size="sm">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>{copy.openWebsite}</span>
                  <ArrowUpRight className="size-4" />
                </a>
              </Button>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}

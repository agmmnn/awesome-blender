import * as React from "react";
import {
    ArrowUpRight,
    Blocks,
    Bookmark,
    Check,
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    Link2,
    Maximize2,
    Scale,
    Star,
    X,
} from "lucide-react";
import {
    formatAddedDate,
    formatCompactStars,
    formatUpdatedInfo,
} from "@/components/directory-card";
import { Button } from "@/components/ui/button";
import {
    DIRECTORY_DATA,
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
import { getLandingCopy } from "@/lib/landing-copy";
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
    onSelectBreadcrumb?: (
        item: DirectoryItem,
        target: "section" | "category"
    ) => void;
    onSelectCategory: (
        sectionId: DirectoryItem["sectionId"],
        categorySlug: string,
        subgroupId?: string | null
    ) => void;
    onOpenDetail: (item: DirectoryItem) => void;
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
    onSelectBreadcrumb,
    onSelectCategory,
    onOpenDetail,
}: ItemDetailDialogProps) {
    const [copied, setCopied] = React.useState(false);
    const [avatarError, setAvatarError] = React.useState(false);
    const [failedImages, setFailedImages] = React.useState<Set<string>>(
        () => new Set()
    );
    const [failedLargeImages, setFailedLargeImages] = React.useState<Set<string>>(
        () => new Set()
    );
    const [galleryIndex, setGalleryIndex] = React.useState(0);
    const [lightboxOpen, setLightboxOpen] = React.useState(false);
    const scrollRef = React.useRef<HTMLDivElement | null>(null);
    const copy = getCopy(lang);
    const landing = getLandingCopy(lang);

    const gallery = React.useMemo(() => {
        if (!item) return [];
        const urls =
            item.previewImageUrls && item.previewImageUrls.length > 0
                ? item.previewImageUrls
                : item.previewImageUrl
                  ? [item.previewImageUrl]
                  : [];
        return urls.filter((url) => !failedImages.has(url));
    }, [item, failedImages]);
    const galleryCursor = Math.min(galleryIndex, Math.max(0, gallery.length - 1));
    const rawGalleryImage = gallery[galleryCursor] ?? null;
    const highResCandidate =
        rawGalleryImage &&
        rawGalleryImage === item?.previewImageUrl &&
        rawGalleryImage.includes("/hqdefault.jpg")
            ? rawGalleryImage.replace("/hqdefault.jpg", "/maxresdefault.jpg")
            : rawGalleryImage;
    const galleryImage =
        highResCandidate && !failedLargeImages.has(highResCandidate)
            ? highResCandidate
            : rawGalleryImage;
    const licenseLinks = item
        ? item.secondaryLinks
              .map((link, index) => ({
                  ...link,
                  label:
                      getItemSecondaryLinkLabel(item, index, localeBundle) ||
                      link.label ||
                      "",
              }))
              .filter((link) => link.type === "license")
        : [];
    const marketLinks = item
        ? item.secondaryLinks
              .map((link, index) => ({
                  ...link,
                  label:
                      getItemSecondaryLinkLabel(item, index, localeBundle) ||
                      link.label ||
                      "",
              }))
              .filter((link) => link.type === "market")
        : [];

    const stepGallery = (direction: number) => {
        if (gallery.length < 2) return;
        setGalleryIndex(
            (galleryCursor + direction + gallery.length) % gallery.length
        );
    };
    const stripColon = (value: string) => value.replace(/[:：]\s*$/, "");
    const licenseExplanation = (value: string) => {
        const match = value.match(/^[^—–]{1,28}[—–]\s*(.+)$/);
        return match ? match[1] : value;
    };


    React.useEffect(() => {
        setCopied(false);
        setAvatarError(false);
        setFailedImages(new Set());
        setFailedLargeImages(new Set());
        setGalleryIndex(0);
        setLightboxOpen(false);
        scrollRef.current?.scrollTo({ top: 0 });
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
            if (lightboxOpen) {
                if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    setLightboxOpen(false);
                    return;
                }
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    if (gallery.length > 1) {
                        e.preventDefault();
                        setGalleryIndex((index) => {
                            const current = Math.min(index, gallery.length - 1);
                            return (
                                (current + (e.key === "ArrowLeft" ? -1 : 1) + gallery.length) %
                                gallery.length
                            );
                        });
                    }
                    return;
                }
            }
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
    }, [dialogRef, onPrev, onNext, lightboxOpen, gallery.length]);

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

    const relatedItems = React.useMemo(() => {
        if (!item) return [];
        const sameCategory = DIRECTORY_DATA.items.filter(
            (candidate) =>
                candidate.id !== item.id &&
                candidate.sectionId === item.sectionId &&
                candidate.categoryId === item.categoryId
        );
        const ranked = [...sameCategory].sort((a, b) => {
            const sameGroup =
                Number(b.subgroupId === item.subgroupId) -
                Number(a.subgroupId === item.subgroupId);
            if (sameGroup !== 0) return sameGroup;
            const stars = (b.githubStars ?? -1) - (a.githubStars ?? -1);
            if (stars !== 0) return stars;
            return a.line - b.line;
        });
        if (ranked.length >= 3) return ranked.slice(0, 3);
        const chosenIds = new Set([item.id, ...ranked.map((r) => r.id)]);
        const sameSection = DIRECTORY_DATA.items
            .filter(
                (candidate) =>
                    !chosenIds.has(candidate.id) &&
                    candidate.sectionId === item.sectionId
            )
            .sort(
                (a, b) =>
                    (b.githubStars ?? -1) - (a.githubStars ?? -1) ||
                    a.line - b.line
            );
        return [...ranked, ...sameSection].slice(0, 3);
    }, [item]);

    const title = item ? getItemTitle(item, localeBundle) : "";
    const description = item ? getItemDescription(item, localeBundle) : "";
    const sectionName = item ? getItemSectionTitle(item, localeBundle) : "";
    const categoryName = item ? getItemCategoryTitle(item, localeBundle) : "";
    const subgroupName = item ? getItemSubgroupTitle(item, localeBundle) : null;

    const githubUrl = item?.githubRepo
        ? `https://github.com/${item.githubRepo}`
        : null;
    const extensionLink = item
        ? (item.secondaryLinks.find((l) =>
              l.url.includes("extensions.blender.org")
          )?.url ??
          (item.url?.includes("extensions.blender.org") ? item.url : null))
        : null;
    const updatedInfo = item
        ? formatUpdatedInfo(item.githubPushedAt, lang)
        : null;
    const addedLabel = item?.addedAt
        ? formatAddedDate(item.addedAt, lang)
        : null;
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
            className="detail-drawer"
        >
            {item && (
                <>
                    <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border/80 bg-card px-4 py-3 sm:px-5">
                        <div className="flex items-center gap-0.5">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                disabled={!hasPrev}
                                onClick={onPrev}
                                title={copy.prevItem}
                                aria-label={copy.prevItem}
                            >
                                <ChevronLeft className="size-4" />
                            </Button>
                            {typeof currentIndex === "number" &&
                                typeof totalCount === "number" && (
                                    <span className="min-w-[3.5rem] px-1 text-center text-[11.5px] font-medium tabular-nums text-muted-foreground">
                                        {currentIndex + 1} / {totalCount}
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
                            >
                                <ChevronRight className="size-4" />
                            </Button>
                        </div>

                        <div className="flex items-center gap-0.5">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => onToggleStar(item.id)}
                                aria-pressed={isStarred}
                                title={
                                    isStarred
                                        ? copy.removeFromSaved
                                        : copy.saveToStack
                                }
                                aria-label={
                                    isStarred
                                        ? copy.removeFromSaved
                                        : copy.saveToStack
                                }
                                className={cn(isStarred && "text-primary")}
                            >
                                <Bookmark
                                    className={cn(
                                        "size-4",
                                        isStarred && "fill-current"
                                    )}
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
                                    <X className="size-[18px]" />
                                </Button>
                            </form>
                        </div>
                    </header>

                    <div
                        ref={scrollRef}
                        className="filter-rail flex-1 overflow-y-auto"
                    >
                        <div className="detail-hero-wash px-5 pb-6 pt-6 sm:px-7">
                            <div className="flex items-start gap-4">
                                {item.avatarUrl && !avatarError ? (
                                    <img
                                        src={item.avatarUrl}
                                        alt=""
                                        width={64}
                                        height={64}
                                        onError={() => setAvatarError(true)}
                                        className="size-16 shrink-0 rounded-[14px] object-contain"
                                    />
                                ) : (
                                    <span
                                        aria-hidden="true"
                                        className="grid size-16 shrink-0 place-items-center rounded-[14px] bg-muted font-editorial text-[32px] font-semibold leading-none text-primary"
                                    >
                                        {title.trim().charAt(0).toUpperCase() ||
                                            "•"}
                                    </span>
                                )}

                                <div className="min-w-0 flex-1">
                                    <p className="drawer-eyebrow flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                        <button
                                            type="button"
                                            title={`Filter by ${sectionName}`}
                                            onClick={() =>
                                                item &&
                                                onSelectBreadcrumb?.(item, "section")
                                            }
                                            className="drawer-crumb cursor-pointer"
                                        >
                                            {sectionName}
                                        </button>
                                        <span className="opacity-50" aria-hidden="true">/</span>
                                        <button
                                            type="button"
                                            title={`Filter by ${categoryName}`}
                                            onClick={() =>
                                                item &&
                                                onSelectBreadcrumb?.(item, "category")
                                            }
                                            className="drawer-crumb cursor-pointer"
                                        >
                                            {categoryName}
                                        </button>
                                    </p>
                                    <h2
                                        id="item-detail-title"
                                        className="mt-1.5 font-editorial text-[clamp(25px,3.4vw,32px)] font-bold leading-[1.12] tracking-[-0.022em] text-foreground"
                                    >
                                        {title}
                                    </h2>
                                    {item.domainLabel && (
                                        <p className="mt-1.5 break-all text-[12.5px] text-muted-foreground">
                                            {item.domainLabel}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground">
                                <span
                                    className={cn(
                                        "font-semibold",
                                        item.isPaid
                                            ? "meta-price-paid"
                                            : "meta-price-free"
                                    )}
                                >
                                    {item.isPaid
                                        ? copy.paidBadgeFull
                                        : copy.freeBadgeFull}
                                </span>
                                {item.isNew && (
                                    <>
                                        <span
                                            aria-hidden="true"
                                            className="text-border"
                                        >
                                            ·
                                        </span>
                                        <span className="meta-new font-semibold">
                                            {landing.newTag}
                                        </span>
                                    </>
                                )}
                                {item.githubStars !== null && githubUrl && (
                                    <>
                                        <span
                                            aria-hidden="true"
                                            className="text-border"
                                        >
                                            ·
                                        </span>
                                        <a
                                            href={githubUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title={copy.githubStarsTooltip(
                                                item.githubStars,
                                                updatedInfo
                                            )}
                                            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
                                        >
                                            <Star
                                                className="size-3 fill-[#e0a13c] text-[#e0a13c]"
                                                aria-hidden="true"
                                            />
                                            {formatCompactStars(
                                                item.githubStars
                                            )}
                                        </a>
                                    </>
                                )}
                                {updatedInfo && (
                                    <>
                                        <span
                                            aria-hidden="true"
                                            className="text-border"
                                        >
                                            ·
                                        </span>
                                        <span
                                            className={cn(
                                                updatedInfo.isStale &&
                                                    "opacity-60"
                                            )}
                                        >
                                            {landing.updatedLabel(
                                                updatedInfo.shortLabel
                                            )}
                                        </span>
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="space-y-7 px-5 pb-7 pt-5 sm:px-7">
                            {galleryImage && (
                                <div className="detail-gallery">
                                    <button
                                        type="button"
                                        onClick={() => setLightboxOpen(true)}
                                        aria-label={`Open larger preview of ${title}`}
                                        className="detail-preview-button pressable group block w-full cursor-zoom-in overflow-hidden rounded-xl border border-border/70 bg-muted/40"
                                    >
                                        <img
                                            key={galleryImage}
                                            src={galleryImage}
                                            alt={title}
                                            decoding="async"
                                            onError={() => {
                                                if (galleryImage && galleryImage !== rawGalleryImage) {
                                                    const highRes = galleryImage;
                                                    setFailedLargeImages((previous) => {
                                                        const next = new Set(previous);
                                                        next.add(highRes);
                                                        return next;
                                                    });
                                                } else if (rawGalleryImage) {
                                                    const failed = rawGalleryImage;
                                                    setFailedImages((previous) => {
                                                        const next = new Set(previous);
                                                        next.add(failed);
                                                        return next;
                                                    });
                                                }
                                            }}
                                            className="max-h-72 w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
                                        />
                                        <span className="detail-preview-action">
                                            <Maximize2 className="size-3" />
                                            Enlarge preview
                                        </span>
                                    </button>
                                    {gallery.length > 1 && (
                                        <div
                                            className="detail-gallery-strip"
                                            role="group"
                                            aria-label="Preview gallery"
                                        >
                                            {gallery.map((url, index) => (
                                                <button
                                                    key={url}
                                                    type="button"
                                                    aria-pressed={index === galleryCursor}
                                                    aria-label={`Show preview ${index + 1} of ${gallery.length}`}
                                                    onClick={() => setGalleryIndex(index)}
                                                    className="detail-gallery-thumb pressable cursor-pointer overflow-hidden rounded-lg border"
                                                >
                                                    <img
                                                        src={url}
                                                        alt=""
                                                        loading="lazy"
                                                        decoding="async"
                                                        onError={() =>
                                                            setFailedImages((previous) => {
                                                                const next = new Set(previous);
                                                                next.add(url);
                                                                return next;
                                                            })
                                                        }
                                                        className="size-full object-cover"
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            <section aria-labelledby="detail-description-heading">
                                <h3
                                    id="detail-description-heading"
                                    className="filter-heading"
                                >
                                    {stripColon(copy.descriptionHeading)}
                                </h3>
                                <p className="mt-2.5 text-[15px] leading-[1.75] text-foreground/90">
                                    {description}
                                </p>
                            </section>

                            {(addedLabel ||
                                item.licenses.length > 0 ||
                                licenseLinks.length > 0 ||
                                extensionLink ||
                                githubUrl ||
                                marketLinks.length > 0 ||
                                item.url) && (
                                <section
                                    aria-label="License and resource links"
                                    className="space-y-5 border-t border-border/70 pt-6"
                                >
                                    {addedLabel && (
                                        <p className="text-xs text-muted-foreground">
                                            {copy.addedOn(addedLabel)}
                                        </p>
                                    )}

                                    {(item.licenses.length > 0 ||
                                        licenseLinks.length > 0) && (
                                        <div>
                                            <h3 className="filter-heading flex items-center gap-1.5">
                                                <Scale
                                                    className="size-3"
                                                    aria-hidden="true"
                                                />
                                                {stripColon(copy.licenseHeading)}
                                            </h3>
                                            {item.licenses.length > 0 && (
                                                <ul className="mt-2 space-y-1.5 text-[13px] leading-6 text-foreground/85">
                                                    {item.licenses.map((lic) => (
                                                        <li key={lic}>
                                                            {licenseExplanation(
                                                                copy.licenseLong[
                                                                    lic
                                                                ] ??
                                                                    lic.toUpperCase()
                                                            )}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                            {licenseLinks.length > 0 && (
                                                <div className="mt-2.5 flex flex-wrap gap-2">
                                                    {licenseLinks.map((link, index) => (
                                                        <Button
                                                            key={`license-${link.url}-${index}`}
                                                            asChild
                                                            variant="outline"
                                                            size="sm"
                                                        >
                                                            <a
                                                                href={link.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                            >
                                                                <Scale className="size-3" />
                                                                <span>
                                                                    {link.label}
                                                                </span>
                                                                <ExternalLink className="size-3 opacity-55" />
                                                            </a>
                                                        </Button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {(item.url ||
                                        githubUrl ||
                                        extensionLink ||
                                        marketLinks.length > 0) && (
                                        <div>
                                            <h3 className="filter-heading">
                                                {stripColon(copy.linksHeading)}
                                            </h3>
                                            <div className="mt-2.5 flex flex-wrap gap-2">
                                                {item.url &&
                                                    item.url !== extensionLink &&
                                                    item.url !== githubUrl && (
                                                        <Button
                                                            asChild
                                                            variant="outline"
                                                            size="sm"
                                                        >
                                                            <a
                                                                href={item.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                            >
                                                                <span>
                                                                    {copy.openWebsite}
                                                                </span>
                                                                <ExternalLink className="size-3 opacity-55" />
                                                            </a>
                                                        </Button>
                                                    )}

                                                {githubUrl && (
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        size="sm"
                                                    >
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
                                                            <span className="max-w-[210px] truncate">
                                                                {item.githubRepo}
                                                            </span>
                                                            <ExternalLink className="size-3 opacity-55" />
                                                        </a>
                                                    </Button>
                                                )}

                                                {extensionLink && (
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        size="sm"
                                                    >
                                                        <a
                                                            href={extensionLink}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                        >
                                                            <Blocks className="size-3.5" />
                                                            <span>
                                                                Blender Extensions
                                                            </span>
                                                            <ExternalLink className="size-3 opacity-55" />
                                                        </a>
                                                    </Button>
                                                )}

                                                {marketLinks.map((link, index) => {
                                                    if (
                                                        link.url === extensionLink ||
                                                        link.url === githubUrl ||
                                                        link.url === item.url
                                                    ) {
                                                        return null;
                                                    }
                                                    return (
                                                        <Button
                                                            key={`market-${link.url}-${index}`}
                                                            asChild
                                                            variant="outline"
                                                            size="sm"
                                                        >
                                                            <a
                                                                href={link.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                            >
                                                                <span>{link.label}</span>
                                                                <ExternalLink className="size-3 opacity-55" />
                                                            </a>
                                                        </Button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </section>
                            )}

                            {relatedItems.length > 0 && (
                                <section
                                    aria-labelledby="related-heading"
                                    className="border-t border-border/70 pt-6"
                                >
                                    <div className="flex items-baseline justify-between gap-3">
                                        <h3
                                            id="related-heading"
                                            className="filter-heading text-foreground"
                                        >
                                            {landing.relatedHeading}
                                        </h3>
                                        <span className="text-[11px] text-muted-foreground">
                                            {landing.relatedSubtitle}
                                        </span>
                                    </div>

                                    <div className="mt-3 flex flex-col gap-0.5">
                                        {relatedItems.map((related) => {
                                            const relTitle = getItemTitle(
                                                related,
                                                localeBundle
                                            );
                                            return (
                                                <button
                                                    key={related.id}
                                                    type="button"
                                                    onClick={() =>
                                                        onOpenDetail(related)
                                                    }
                                                    className="related-row flex w-full cursor-pointer items-center gap-3 rounded-lg border border-transparent px-2.5 py-2.5 text-left"
                                                >
                                                    {related.avatarUrl ? (
                                                        <img
                                                            src={
                                                                related.avatarUrl
                                                            }
                                                            alt=""
                                                            width={36}
                                                            height={36}
                                                            loading="lazy"
                                                            className="size-9 shrink-0 rounded-lg object-contain"
                                                        />
                                                    ) : (
                                                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted font-editorial text-lg text-primary">
                                                            {relTitle.charAt(0)}
                                                        </span>
                                                    )}
                                                    <span className="min-w-0 flex-1">
                                                        <span className="block truncate text-[13.5px] font-semibold text-foreground">
                                                            {relTitle}
                                                        </span>
                                                        <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                                                            <span
                                                                className={
                                                                    related.isPaid
                                                                        ? "meta-price-paid"
                                                                        : "meta-price-free"
                                                                }
                                                            >
                                                                {related.isPaid
                                                                    ? copy.paidBadge
                                                                    : copy.freeBadge}
                                                            </span>
                                                            {related.githubStars !==
                                                                null && (
                                                                <>
                                                                    <span aria-hidden="true">
                                                                        ·
                                                                    </span>
                                                                    <span className="inline-flex items-center gap-1">
                                                                        <Star className="size-2.5 fill-[#e0a13c] text-[#e0a13c]" />
                                                                        {formatCompactStars(
                                                                            related.githubStars
                                                                        )}
                                                                    </span>
                                                                </>
                                                            )}
                                                        </span>
                                                    </span>
                                                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
                                                </button>
                                            );
                                        })}
                                    </div>
                                </section>
                            )}
                        </div>
                    </div>

                    <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-card px-4 py-3.5 sm:px-5">
                        <div className="flex items-center gap-2">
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
                    </footer>

                    {lightboxOpen && galleryImage && (
                        <div
                            className="detail-lightbox"
                            role="dialog"
                            aria-modal="true"
                            aria-label={`${title} preview`}
                            onClick={(event) => {
                                if (event.target === event.currentTarget) {
                                    setLightboxOpen(false);
                                }
                            }}
                        >
                            <div className="detail-lightbox-top">
                                <span className="detail-lightbox-count">
                                    {gallery.length > 1
                                        ? `${galleryCursor + 1} / ${gallery.length}`
                                        : "Preview"}
                                </span>
                                <button
                                    type="button"
                                    aria-label={copy.close}
                                    autoFocus
                                    onClick={() => setLightboxOpen(false)}
                                    className="detail-lightbox-close pressable grid size-9 place-items-center rounded-lg"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>
                            <div className="detail-lightbox-stage">
                                {gallery.length > 1 && (
                                    <button
                                        type="button"
                                        aria-label="Previous preview"
                                        onClick={() => stepGallery(-1)}
                                        className="detail-lightbox-nav pressable grid size-10 place-items-center rounded-full"
                                    >
                                        <ChevronLeft className="size-5" />
                                    </button>
                                )}
                                <img src={galleryImage} alt={`${title} — enlarged preview ${galleryCursor + 1}`} />
                                {gallery.length > 1 && (
                                    <button
                                        type="button"
                                        aria-label="Next preview"
                                        onClick={() => stepGallery(1)}
                                        className="detail-lightbox-nav pressable grid size-10 place-items-center rounded-full"
                                    >
                                        <ChevronRight className="size-5" />
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </>
            )}
        </dialog>
    );
}

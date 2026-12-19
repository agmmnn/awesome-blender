import * as React from "react";
import { Check, Copy, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    getItemCategoryTitle,
    getItemDescription,
    getItemTitle,
    type DirectoryItem,
    type Locale,
    type LocaleBundle,
} from "@/lib/catalog";
import { getCopy } from "@/lib/i18n";

interface StackDialogProps {
    dialogRef: React.RefObject<HTMLDialogElement | null>;
    items: DirectoryItem[];
    lang: Locale;
    localeBundle: LocaleBundle | null;
    onRemoveItem: (id: string) => void;
    onClearAll: () => void;
}

export function StackDialog({
    dialogRef,
    items,
    lang,
    localeBundle,
    onRemoveItem,
    onClearAll,
}: StackDialogProps) {
    const [copied, setCopied] = React.useState(false);
    const copy = getCopy(lang);

    React.useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) {
            dialog.showModal();
        }
    }, [dialogRef]);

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

    const markdownExport = React.useMemo(() => {
        if (items.length === 0) return "";
        const lines = ["# My Blender Stack", ""];
        for (const item of items) {
            const title = getItemTitle(item, localeBundle);
            const desc = getItemDescription(item, localeBundle);
            lines.push(`- [${title}](${item.url}) - ${desc}`);
        }
        return lines.join("\n");
    }, [items, localeBundle]);

    const handleCopyMarkdown = async () => {
        if (!markdownExport) return;
        await navigator.clipboard.writeText(markdownExport);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    return (
        <dialog
            ref={dialogRef}
            closedby="any"
            aria-labelledby="saved-stack-title"
            className="stack-dialog"
        >
            <div className="detail-hero-wash flex items-center justify-between border-b border-border/70 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-2">
                    <h2
                        id="saved-stack-title"
                        className="font-editorial text-[23px] font-bold tracking-[-0.02em]"
                    >
                        {copy.stackTitle}
                    </h2>
                    <span className="text-xs font-medium tabular-nums text-muted-foreground">
                        {items.length}
                    </span>
                </div>

                <form method="dialog">
                    <Button
                        type="submit"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Close dialog"
                        autoFocus
                    >
                        <X className="size-4" />
                    </Button>
                </form>
            </div>

            <div className="filter-rail flex-1 overflow-y-auto p-5 space-y-3 sm:p-6">
                {items.length === 0 ? (
                    <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-muted/25 px-5 py-8 text-center">
                        <img
                            src="/art/pixel-island.webp"
                            alt=""
                            width={268}
                            height={363}
                            loading="lazy"
                            className="mb-3 h-28 w-auto opacity-90 drop-shadow-[0_14px_14px_rgba(30,22,15,0.16)]"
                        />
                        <p className="max-w-sm text-sm leading-6 text-muted-foreground">
                            {copy.stackEmpty}
                        </p>
                    </div>
                ) : (
                    <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/80 bg-background/45">
                        {items.map((item) => {
                            const title = getItemTitle(item, localeBundle);
                            const cat = getItemCategoryTitle(
                                item,
                                localeBundle
                            );
                            return (
                                <div
                                    key={item.id}
                                    className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm"
                                >
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <a
                                                href={item.url ?? "#"}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="truncate font-semibold hover:text-primary"
                                            >
                                                {title}
                                            </a>
                                            <span className="hidden truncate text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground sm:block">
                                                {cat}
                                            </span>
                                        </div>
                                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                            {getItemDescription(
                                                item,
                                                localeBundle
                                            )}
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() => onRemoveItem(item.id)}
                                        aria-label={`Remove ${title}`}
                                        className="text-muted-foreground hover:text-destructive"
                                    >
                                        <X className="size-3.5" />
                                    </Button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-card px-5 py-3.5 sm:px-6">
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={items.length === 0}
                    onClick={onClearAll}
                    className="text-muted-foreground hover:text-destructive"
                >
                    <Trash2 className="size-3.5" />
                    {copy.clearAll}
                </Button>

                <Button
                    type="button"
                    size="sm"
                    disabled={items.length === 0}
                    onClick={handleCopyMarkdown}
                >
                    <span
                        className="inline-flex items-center gap-1.5 transition-[filter,opacity] duration-150 ease-out"
                        style={{
                            filter: copied ? "blur(0px)" : undefined,
                        }}
                    >
                        {copied ? (
                            <>
                                <Check className="size-3.5" />
                                {copy.copiedMarkdown}
                            </>
                        ) : (
                            <>
                                <Copy className="size-3.5" />
                                {copy.copyMarkdown}
                            </>
                        )}
                    </span>
                </Button>
            </div>
        </dialog>
    );
}

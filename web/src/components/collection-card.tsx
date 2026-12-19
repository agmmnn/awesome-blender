import { cn } from "@/lib/utils";

export type CollectionId = "open-source" | "ai-mcp" | "modelling" | "learn";

function CollectionGlyph({ id }: { id: CollectionId }) {
    if (id === "open-source") {
        return (
            <svg viewBox="0 0 48 48" aria-hidden="true" className="size-12">
                <path d="M24 7 39 15 24 23 9 15Z" fill="#ffb15c" />
                <path d="M9 15 24 23v19L9 34Z" fill="#e96816" />
                <path d="M39 15 24 23v19l15-8Z" fill="#ff8c1a" />
                <path d="M24 7 39 15 24 23 9 15Z M9 15 24 23v19L9 34ZM39 15 24 23v19l15-8Z" fill="none" stroke="#703407" strokeWidth="1.5" strokeLinejoin="round" />
                <path d="M24 23v19M16.5 19 31.5 27" fill="none" stroke="#703407" strokeOpacity=".42" strokeWidth="1.1" />
            </svg>
        );
    }
    if (id === "ai-mcp") {
        return (
            <svg viewBox="0 0 48 48" aria-hidden="true" className="size-12">
                <path d="M24 8 34 18 24 28 14 18Z" fill="#b895f7" />
                <path d="M24 8 14 18l10 10Z" fill="#8b5ee8" />
                <path d="M24 28 34 18 24 40Z" fill="#6e42ca" />
                <path d="M14 18 24 8l10 10-10 10Zm0 0 10 22 10-22" fill="#ff8c1a" fillOpacity=".92" stroke="#42217e" strokeWidth="1.4" strokeLinejoin="round" />
                <path d="M5 20h6M37 20h6M10 35l5-3M33 32l5 3" fill="none" stroke="#5a35a1" strokeWidth="1.6" strokeLinecap="round" />
                <circle cx="5" cy="20" r="2.1" fill="#ff8c1a" />
                <circle cx="43" cy="20" r="2.1" fill="#ff8c1a" />
                <circle cx="10" cy="35" r="1.7" fill="#6e42ca" />
                <circle cx="38" cy="35" r="1.7" fill="#6e42ca" />
            </svg>
        );
    }
    if (id === "modelling") {
        return (
            <svg viewBox="0 0 48 48" aria-hidden="true" className="size-12">
                <path d="M4 35 15 21l8 7 8-14 13 21Z" fill="#52c7ad" />
                <path d="M15 21 23 28 31 14 26 35H12Z" fill="#178b80" />
                <path d="M15 21 12 35h11Z" fill="#74dfc5" />
                <path d="M31 14 38 35H26Z" fill="#0e756d" />
                <path d="M4 35 15 21l8 7 8-14 13 21Z" fill="none" stroke="#0d514d" strokeWidth="1.5" strokeLinejoin="round" />
                <path d="M15 21 12 35M23 28l3 7M31 14l-5 21M23 28 15 21" fill="none" stroke="#d6fff2" strokeOpacity=".58" strokeWidth="1.1" />
                <circle cx="37" cy="12" r="3.4" fill="#ffbf58" />
            </svg>
        );
    }
    return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className="size-12">
            <path d="M24 10c-5-3-11-3-17-1v26c6-2 12-2 17 1Z" fill="#ffd36e" />
            <path d="M24 10c5-3 11-3 17-1v26c-6-2-12-2-17 1Z" fill="#f5a623" />
            <path d="M24 10v26" stroke="#8c4c00" strokeWidth="1.6" />
            <path d="M12 16c2.5-.5 5-.2 7 .7M12 21c2.5-.5 5-.2 7 .7M12 26c2.5-.5 5-.2 7 .7M29 16.7c2-.9 4.5-1.2 7-.7M29 21.7c2-.9 4.5-1.2 7-.7M29 26.7c2-.9 4.5-1.2 7-.7" fill="none" stroke="#8c4c00" strokeOpacity=".55" strokeWidth="1.35" strokeLinecap="round" />
            <path d="M24 10c-5-3-11-3-17-1v26c6-2 12-2 17 1 5-3 11-3 17-1V9c-6-2-12-2-17 1Z" fill="none" stroke="#8c4c00" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M33 3l2 4 4.5.7-3.2 3.2.7 4.5-4-2.1-4 2.1.7-4.5-3.2-3.2L31 7Z" fill="#ff8c1a" stroke="#8c4c00" strokeWidth="1" />
        </svg>
    );
}

export function CollectionCard({
    id,
    index,
    label,
    count,
    active,
    onClick,
}: {
    id: CollectionId;
    index: string;
    label: string;
    count: number;
    active: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            aria-pressed={active}
            onClick={onClick}
            className={cn(
                "collection-card pressable group cursor-pointer text-left",
                `collection-card--${id}`,
                active && "is-active"
            )}
        >
            <span className="collection-art shrink-0">
                <CollectionGlyph id={id} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
                <span className="collection-card-top">
                    <span className="collection-card-index">{index}</span>
                    <span className="collection-card-count tabular-nums">{count}</span>
                </span>
                <span className="collection-card-label">{label}</span>
            </span>
        </button>
    );
}

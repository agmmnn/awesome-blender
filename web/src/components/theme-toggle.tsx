import * as React from "react";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";

export type ShadingMode = "solid" | "material" | "wireframe";

const MODES: Array<{ id: ShadingMode; label: string; hint: string }> = [
    { id: "wireframe", label: "Wireframe", hint: "Blender outline viewport" },
    { id: "solid", label: "Solid", hint: "Blender UI grey — dark" },
    { id: "material", label: "Material", hint: "Warm cream preview — light" },
];

function getStoredMode(): ShadingMode {
    try {
        const saved = localStorage.getItem("blender-shading");
        if (saved === "solid" || saved === "material" || saved === "wireframe") {
            return saved;
        }
    } catch {}
    return window.matchMedia("(prefers-color-scheme: light)").matches
        ? "material"
        : "solid";
}

export function applyShading(mode: ShadingMode) {
    const root = document.documentElement;
    const light = mode === "material";
    root.dataset.shading = mode;
    root.dataset.theme = light ? "light" : "dark";
    const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="color-scheme"]'
    );
    if (meta) meta.content = light ? "light" : "dark";
}

function ShadingGlyph({ mode }: { mode: ShadingMode }) {
    if (mode === "wireframe") {
        return (
            <svg viewBox="0 0 18 18" aria-hidden="true" className="size-[17px]">
                <circle cx="9" cy="9" r="6.15" fill="none" stroke="currentColor" strokeWidth="1.3" />
                <ellipse cx="9" cy="9" rx="2.75" ry="6.15" fill="none" stroke="currentColor" strokeWidth="1.1" />
                <path d="M2.95 9h12.1M4.1 5.65h9.8M4.1 12.35h9.8" fill="none" stroke="currentColor" strokeWidth="1.05" />
                <path d="M9 2.85v12.3" stroke="currentColor" strokeWidth="1.05" />
            </svg>
        );
    }
    if (mode === "material") {
        return (
            <svg viewBox="0 0 18 18" aria-hidden="true" className="size-[17px]">
                <defs>
                    <clipPath id="blender-material-sphere">
                        <circle cx="9" cy="9" r="6.25" />
                    </clipPath>
                </defs>
                <g clipPath="url(#blender-material-sphere)">
                    <rect x="2.6" y="2.6" width="12.8" height="12.8" fill="#ff9a38" />
                    <path d="M2.7 2.7h6.3v6.3H2.7zM9 9h6.3v6.3H9z" fill="#fff2dd" />
                    <path d="M9 2.7h6.3v6.3H9z" fill="#ffd08a" />
                    <path d="M2.7 9h6.3v6.3H2.7z" fill="#dc5d12" />
                    <ellipse cx="6.4" cy="5.5" rx="2" ry="1.15" fill="#fff" opacity=".42" transform="rotate(-32 6.4 5.5)" />
                </g>
                <circle cx="9" cy="9" r="6.25" fill="none" stroke="#ffb25c" strokeOpacity=".6" strokeWidth=".9" />
            </svg>
        );
    }
    return (
        <svg viewBox="0 0 18 18" aria-hidden="true" className="size-[17px]">
            <circle cx="9" cy="9" r="6.25" fill="currentColor" />
            <path
                d="M11.1 3.05c2.15 1.15 3.55 3.33 3.55 5.95 0 3.45-2.75 6.25-6.2 6.25-.78 0-1.55-.15-2.22-.42 2.5-.25 5.02-2.1 5.38-5.35.25-2.35-.05-4.55-.51-6.43Z"
                fill="rgba(0,0,0,.38)"
            />
            <ellipse cx="6.35" cy="6.05" rx="1.55" ry="1.25" fill="rgba(255,255,255,.62)" transform="rotate(-30 6.35 6.05)" />
        </svg>
    );
}

export function ThemeToggle() {
    const [mode, setMode] = React.useState<ShadingMode>("solid");

    React.useEffect(() => {
        const sync = () => {
            const stored = getStoredMode();
            setMode(stored);
            applyShading(stored);
        };
        sync();
        const mq = window.matchMedia("(prefers-color-scheme: light)");
        mq.addEventListener("change", sync);
        return () => mq.removeEventListener("change", sync);
    }, []);

    const choose = React.useCallback((next: ShadingMode) => {
        setMode(next);
        applyShading(next);
        try {
            localStorage.setItem("blender-shading", next);
        } catch {}
    }, []);

    // Z cycles shading like Blender's Z pie; Shift+Z toggles wireframe.
    const lastSolidRef = React.useRef<ShadingMode>("solid");
    React.useEffect(() => {
        if (mode !== "wireframe") lastSolidRef.current = mode;
    }, [mode]);
    React.useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() !== "z" || event.metaKey || event.ctrlKey || event.altKey) return;
            const target = event.target as HTMLElement | null;
            if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
            event.preventDefault();
            if (event.shiftKey) {
                choose(mode === "wireframe" ? lastSolidRef.current : "wireframe");
                return;
            }
            const order = MODES.map((item) => item.id);
            choose(order[(order.indexOf(mode) + 1) % order.length]);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [mode, choose]);

    return (
        <div
            role="group"
            aria-label="Viewport shading"
            className="shading-switcher shrink-0"
        >
            {MODES.map((item) => (
                <Tooltip key={item.id}>
                    <TooltipTrigger asChild>
                        <button
                            type="button"
                            aria-label={`${item.label} shading`}
                            aria-pressed={mode === item.id}
                            title={`${item.label} — ${item.hint} (Z to cycle)`}
                            onClick={() => choose(item.id)}
                            className="shading-mode-btn pressable grid size-7 cursor-pointer place-items-center rounded-md"
                        >
                            <ShadingGlyph mode={item.id} />
                        </button>
                    </TooltipTrigger>
                    <TooltipContent>
                        {item.label}
                        <span className="ml-1.5 opacity-60">Z</span>
                    </TooltipContent>
                </Tooltip>
            ))}
        </div>
    );
}

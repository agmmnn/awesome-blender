import * as React from "react";

export type ShadingMode = "solid" | "material" | "wireframe";

const MODES: Array<{ id: ShadingMode; label: string; hint: string }> = [
    { id: "solid", label: "Solid", hint: "Blender UI grey — dark" },
    { id: "material", label: "Material", hint: "Warm cream preview — light" },
    { id: "wireframe", label: "Wireframe", hint: "Outline-only sketch mode" },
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
                <circle cx="9" cy="9" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.25" />
                <ellipse cx="9" cy="9" rx="2.8" ry="6.25" fill="none" stroke="currentColor" strokeWidth="1.1" />
                <path d="M2.9 9h12.2M4.05 5.7h9.9M4.05 12.3h9.9" fill="none" stroke="currentColor" strokeWidth="1.05" />
            </svg>
        );
    }
    return (
        <svg viewBox="0 0 18 18" aria-hidden="true" className="size-[17px]">
            <circle cx="9" cy="9" r="6.25" fill={mode === "material" ? "#ff8c1a" : "currentColor"} />
            <path
                d={
                    mode === "material"
                        ? "M5.7 6.2c.8-1.2 2-1.9 3.4-2"
                        : "M9 2.75a6.25 6.25 0 000 12.5 4.3 4.3 0 010-12.5z"
                }
                fill={mode === "material" ? "rgba(255,255,255,.72)" : "rgba(0,0,0,.26)"}
            />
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

    const choose = (next: ShadingMode) => {
        setMode(next);
        applyShading(next);
        try {
            localStorage.setItem("blender-shading", next);
        } catch {}
    };

    return (
        <div
            role="group"
            aria-label="Viewport shading"
            title={`Viewport shading: ${mode}`}
            className="shading-switcher shrink-0"
        >
            {MODES.map((item) => (
                <button
                    key={item.id}
                    type="button"
                    aria-label={`${item.label} shading`}
                    aria-pressed={mode === item.id}
                    title={`${item.label} — ${item.hint}`}
                    onClick={() => choose(item.id)}
                    className="shading-mode-btn pressable grid size-7 cursor-pointer place-items-center rounded-md"
                >
                    <ShadingGlyph mode={item.id} />
                </button>
            ))}
        </div>
    );
}

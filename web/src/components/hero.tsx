import * as React from "react";
import {
    getPersonaCopy,
    type PersonaCopy,
    type PersonaId,
} from "@/lib/landing-copy";
import type { HeroViewportHandle } from "@/components/hero-viewport";
import type { LandingCopy } from "@/lib/landing-copy";
import type { Locale } from "@/lib/catalog";

interface HeroProps {
    landing: LandingCopy;
    lang: Locale;
    totalCount: number;
    categoriesCount: number;
    activePersona?: PersonaId;
    onSelectPersona: (persona: PersonaId) => void;
}

export interface HeroHandle {
    rollCube: () => Promise<void>;
}

function useReducedMotion() {
    const [reduced, setReduced] = React.useState(false);
    React.useEffect(() => {
        const query = window.matchMedia("(prefers-reduced-motion: reduce)");
        const sync = () => setReduced(query.matches);
        sync();
        query.addEventListener("change", sync);
        return () => query.removeEventListener("change", sync);
    }, []);
    return reduced;
}

function PosterCube() {
    return (
        <svg
            viewBox="0 0 440 330"
            className="hero-poster-svg"
            aria-hidden="true"
        >
            <g className="hero-poster-grid" stroke="currentColor" fill="none" strokeWidth="1">
                <path d="M30 282 170 190M92 294 225 208M158 298 280 226M235 298 340 240M318 292 405 250" opacity=".32" />
                <path d="M64 252 383 252M36 274 418 274M8 296 438 296" opacity=".22" />
                <path d="M110 224 384 224M140 205 356 205M171 188 327 188" opacity=".18" />
            </g>
            <g transform="translate(219 171)">
                <path d="M0-53 66-19 0 15-66-19Z" fill="#ffb051" />
                <path d="M-66-19 0 15 0 96-66 62Z" fill="#e96714" />
                <path d="M66-19 0 15 0 96 66 62Z" fill="#ff8c1a" />
                <path d="M0-53 66-19 0 15-66-19Z M-66-19 0 15 0 96-66 62Z M66-19 0 15 0 96 66 62Z" fill="none" stroke="#52280a" strokeOpacity=".48" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M0-53V15M0 15V96M-66-19 0-53 66-19M-66-19 0 15 66-19M0 96V15" fill="none" stroke="#3d1d07" strokeOpacity=".26" />
            </g>
        </svg>
    );
}

export const Hero = React.forwardRef<HeroHandle, HeroProps>(function Hero(
    {
        landing,
        lang,
        totalCount,
        categoriesCount,
        activePersona,
        onSelectPersona,
    },
    ref
) {
    const personas = React.useMemo(() => getPersonaCopy(lang), [lang]);
    const initialIndex = Math.max(
        0,
        personas.findIndex((item) => item.id === activePersona)
    );
    const [personaIndex, setPersonaIndex] = React.useState(initialIndex);
    const [dismissed, setDismissed] = React.useState(false);
    const [ready, setReady] = React.useState(false);
    const [cubeDeleted, setCubeDeleted] = React.useState(false);
    const heroRef = React.useRef<HTMLElement | null>(null);
    const mountRef = React.useRef<HTMLDivElement | null>(null);
    const apiRef = React.useRef<HeroViewportHandle | null>(null);
    const queuedDeleteRef = React.useRef(false);
    const reducedMotion = useReducedMotion();
    const current: PersonaCopy = personas[personaIndex] ?? personas[0];

    React.useEffect(() => {
        if (activePersona) {
            const next = personas.findIndex((item) => item.id === activePersona);
            if (next >= 0) setPersonaIndex(next);
        }
    }, [activePersona, personas]);

    React.useEffect(() => {
        setDismissed(false);
    }, [lang]);

    // Rotate the headline persona. Selecting one locks the headline to that filter.
    React.useEffect(() => {
        if (reducedMotion || activePersona || dismissed) return;
        const timer = window.setInterval(() => {
            setPersonaIndex((index) => (index + 1) % personas.length);
        }, 3100);
        return () => window.clearInterval(timer);
    }, [reducedMotion, activePersona, dismissed, personas.length]);

    React.useEffect(() => {
        let cancelled = false;
        let handle: HeroViewportHandle | null = null;
        const target = mountRef.current;
        if (!target) return;
        import("@/components/hero-viewport").then(async ({ mountHeroViewport }) => {
            if (cancelled) return;
            handle = await mountHeroViewport(target, {
                persona: current.id,
                onReady: () => {
                    if (!cancelled) setReady(true);
                },
            });
            if (cancelled) {
                handle.dispose();
                return;
            }
            apiRef.current = handle;
            handle.setPersona(current.id);
            if (queuedDeleteRef.current) {
                queuedDeleteRef.current = false;
                handle.deleteCube();
                setCubeDeleted(true);
            }
        });
        return () => {
            cancelled = true;
            apiRef.current = null;
            handle?.dispose();
        };
        // The viewport is mounted once; persona updates are pushed imperatively.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    React.useEffect(() => {
        apiRef.current?.setPersona(current.id);
    }, [current.id]);

    const rollCube = React.useCallback(async () => {
        setCubeDeleted(false);
        queuedDeleteRef.current = false;
        const handle = apiRef.current;
        if (!handle) return;
        await handle.rollCube();
    }, []);

    React.useImperativeHandle(ref, () => ({ rollCube }), [rollCube]);

    // Easter egg: X removes the default cube and drops Suzanne in with physics.
    React.useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (
                event.defaultPrevented ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                event.key.toLowerCase() !== "x"
            ) {
                return;
            }
            const target = event.target as HTMLElement | null;
            if (
                target?.closest(
                    "input, textarea, select, [contenteditable='true']"
                ) ||
                document.querySelector("dialog[open]")
            ) {
                return;
            }
            const hero = heroRef.current;
            if (!hero) return;
            const rect = hero.getBoundingClientRect();
            if (rect.bottom < 90 || rect.top > window.innerHeight - 40) return;
            if (cubeDeleted) return;
            event.preventDefault();
            setDismissed(true);
            if (apiRef.current) {
                apiRef.current.deleteCube();
                setCubeDeleted(true);
            } else {
                queuedDeleteRef.current = true;
                setCubeDeleted(true);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [cubeDeleted]);

    const prefixParts = current.prefix.split(/(Blender)/g);

    return (
        <section
            ref={heroRef}
            id="hero"
            aria-labelledby="hero-title"
            data-persona={current.id}
            className="hero-canopy hero-v3 relative w-full"
        >
            {/* A faint viewport grid printed directly on the hero layer. */}
            <div aria-hidden="true" className="hero-grid-pattern absolute inset-0" />

            <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 pb-7 pt-7 sm:px-8 sm:pb-8 sm:pt-9 lg:px-10 lg:pb-9 lg:pt-10">
                <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-4 xl:gap-8">
                    <div className="hero-copy-layer relative z-20 max-w-[730px]">
                        <p className="hero-reveal hero-eyebrow-v3 flex items-center gap-2.5 text-[10.5px] font-bold uppercase tracking-[0.17em] sm:text-[11px]">
                            <span className="hero-eyebrow-mark" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                            </span>
                            {landing.heroEyebrow}
                        </p>

                        <h1
                            id="hero-title"
                            className="hero-v3-title mt-4 font-editorial text-[clamp(34px,4.15vw,60px)] font-extrabold leading-[0.98] tracking-[-0.045em]"
                        >
                            {prefixParts.map((part, index) =>
                                part === "Blender" ? (
                                    <span key={index} className="hero-v3-brand">
                                        {part}
                                    </span>
                                ) : (
                                    <React.Fragment key={index}>{part}</React.Fragment>
                                )
                            )}{" "}
                            <button
                                type="button"
                                onClick={() => {
                                    setDismissed(true);
                                    onSelectPersona(current.id);
                                }}
                                aria-label={`Filter the directory for ${current.label}`}
                                aria-pressed={activePersona === current.id}
                                title={`Click to filter for ${current.label}`}
                                className="persona-swap persona-button cursor-pointer"
                            >
                                <span
                                    key={current.id}
                                    className="persona-swap-inner"
                                >
                                    <span
                                        className="persona-outline"
                                        aria-hidden="true"
                                    >
                                        {current.label}
                                    </span>
                                    <span className="persona-solid">
                                        {current.label}
                                    </span>
                                </span>
                            </button>
                            <span className="persona-punctuation" aria-hidden="true">
                                {current.punctuation}
                            </span>
                        </h1>

                        <p className="hero-reveal hero-subtitle-v3 mt-4 max-w-[550px] text-[15px] font-medium leading-[1.6] sm:text-[16px] sm:leading-7">
                            {landing.heroSubtitle}
                        </p>

                        <p className="hero-reveal hero-meta-v3 mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold">
                            <span>{landing.resourcesCount(totalCount)}</span>
                            <span aria-hidden="true" className="hero-meta-sep">·</span>
                            <span>{landing.categoriesCount(categoriesCount)}</span>
                        </p>
                    </div>

                    <div className="hero-viewport-wrap relative z-10">
                        <div
                            ref={mountRef}
                            tabIndex={0}
                            role="application"
                            aria-label="Interactive Blender viewport. Drag or use arrow keys to orbit. Press X to delete the default cube."
                            className={cnReady(
                                "hero-viewport",
                                ready && "is-ready",
                                cubeDeleted && "is-suzanne"
                            )}
                        >
                            <div className="hero-poster pointer-events-none" aria-hidden="true">
                                <PosterCube />
                            </div>
                            <div className="hero-viewport-tag pointer-events-none">
                                <span className="hero-live-dot" />
                                User Perspective
                            </div>
                            <div className="hero-viewport-hint pointer-events-none">
                                {cubeDeleted
                                    ? "Suzanne says hi! · Drag to orbit"
                                    : "Drag to orbit · Press X"}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
});

function cnReady(...classes: Array<string | false | undefined>) {
    return classes.filter(Boolean).join(" ");
}

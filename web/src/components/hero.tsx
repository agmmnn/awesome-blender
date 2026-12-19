import * as React from "react";
import { ArrowUpRight, Pause, Play, Sparkles } from "lucide-react";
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
    newCount: number;
    onSelectNewArrivals: () => void;
    activePersona?: PersonaId;
    onSelectPersona: (persona: PersonaId) => void;
    onOpenMcp: () => void;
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

export const Hero = React.forwardRef<HeroHandle, HeroProps>(function Hero(
    {
        landing,
        lang,
        totalCount,
        categoriesCount,
        newCount,
        onSelectNewArrivals,
        activePersona,
        onSelectPersona,
        onOpenMcp,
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
    const [poked, setPoked] = React.useState(false);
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
                onRobotPoke: () => {
                    if (!cancelled) setPoked(true);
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

    const deleteCube = React.useCallback(() => {
        setDismissed(true);
        setCubeDeleted(true);
        if (apiRef.current) apiRef.current.deleteCube();
        else queuedDeleteRef.current = true;
    }, []);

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
            deleteCube();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [cubeDeleted, deleteCube]);

    const prefixParts = current.prefix.split(/(Blender)/g);
    const splitCount = (text: string, count: number) => {
        const label = text.replace(String(count), "").trim();
        return { value: count, label };
    };
    const stats = [
        splitCount(landing.resourcesCount(totalCount), totalCount),
        splitCount(landing.categoriesCount(categoriesCount), categoriesCount),
    ];
    const bubbleText = cubeDeleted ? "Suzanne?!" : poked ? null : "Poke me!";

    return (
        <section
            ref={heroRef}
            id="hero"
            aria-labelledby="hero-title"
            data-persona={current.id}
            className="hero-canopy hero-v3 hero-fun relative w-full"
        >
            <div aria-hidden="true" className="hero-grid-pattern absolute inset-0" />
            <div aria-hidden="true" className="hero-fun-glow" />

            <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 pb-8 pt-7 sm:px-8 sm:pt-9 lg:px-10 lg:pb-10 lg:pt-10">
                <div className="hero-fun-grid">
                    <div className="hero-copy-layer relative z-20 min-w-0">
                        {newCount > 0 && (
                            <button
                                type="button"
                                onClick={onSelectNewArrivals}
                                className="hero-sticker hero-pop"
                                style={{ "--reveal-delay": "0ms" } as React.CSSProperties}
                            >
                                <Sparkles className="size-3.5" aria-hidden="true" />
                                <span>{landing.newThisWeekLabel(newCount)}</span>
                                <ArrowUpRight className="hero-sticker-arrow size-3.5" aria-hidden="true" />
                            </button>
                        )}

                        <h1 id="hero-title" className="hero-fun-title">
                            {prefixParts.map((part, index) =>
                                part === "Blender" ? (
                                    <span key={index} className="hero-fun-brand">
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
                                className="persona-pill"
                            >
                                <span key={current.id} className="persona-pill-text">
                                    {Array.from(current.label).map((char, index) => (
                                        <span
                                            key={index}
                                            className="persona-letter"
                                            style={{ "--i": index } as React.CSSProperties}
                                        >
                                            {char === " " ? "\u00a0" : char}
                                        </span>
                                    ))}
                                </span>
                            </button>
                            <span className="persona-punctuation" aria-hidden="true">
                                {current.punctuation}
                            </span>
                        </h1>

                        <p className="hero-reveal hero-subtitle-v3 hero-fun-subtitle">
                            {landing.heroSubtitle}
                        </p>

                        <div className="hero-pop hero-stats" style={{ "--reveal-delay": "120ms" } as React.CSSProperties}>
                            {stats.map((stat, index) => (
                                <div key={stat.label} className="hero-stat" style={{ "--tilt": index % 2 ? "2deg" : "-2deg" } as React.CSSProperties}>
                                    <span className="hero-stat-value">{stat.value}</span>
                                    <span className="hero-stat-label">{stat.label}</span>
                                </div>
                            ))}
                            <button
                                type="button"
                                onClick={onOpenMcp}
                                className="hero-stat hero-stat--mcp"
                                style={{ "--tilt": "-1.5deg" } as React.CSSProperties}
                                aria-haspopup="dialog"
                            >
                                <span className="hero-stat-value">MCP</span>
                                <span className="hero-stat-label">{landing.mcpBadgeLabel}</span>
                                <ArrowUpRight className="hero-sticker-arrow size-3.5" aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    <HeroWindow reducedMotion={reducedMotion}>
                        <div
                            ref={mountRef}
                            tabIndex={0}
                            role="application"
                            aria-label="Interactive Blender viewport. Drag or use arrow keys to orbit. Click the robot for a trick. Press X to delete the default cube."
                            className={cnReady(
                                "hero-viewport",
                                ready && "is-ready",
                                cubeDeleted && "is-suzanne"
                            )}
                        >
                            <div className="hero-poster pointer-events-none" aria-hidden="true">
                                <img
                                    src="/art/hero-poster-light.webp"
                                    alt=""
                                    width={1302}
                                    height={848}
                                    loading="eager"
                                    decoding="async"
                                    fetchPriority="high"
                                    draggable={false}
                                    className="hero-poster-img hero-poster-img--light"
                                />
                                <img
                                    src="/art/hero-poster-dark.webp"
                                    alt=""
                                    width={1302}
                                    height={848}
                                    loading="lazy"
                                    decoding="async"
                                    fetchPriority="high"
                                    draggable={false}
                                    className="hero-poster-img hero-poster-img--dark"
                                />
                            </div>
                            <RobotBubble apiRef={apiRef} ready={ready} text={bubbleText} />
                            <div className="hero-viewport-hint pointer-events-none">
                                Drag to orbit
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={deleteCube}
                            disabled={cubeDeleted}
                            className="hero-cube-chip"
                            title="Delete the default cube (X)"
                        >
                            <kbd className="hero-key">X</kbd>
                            <span>{cubeDeleted ? "Cube deleted" : "Delete cube"}</span>
                        </button>
                        <HeroTimeline apiRef={apiRef} ready={ready} />
                    </HeroWindow>
                </div>
            </div>
        </section>
    );
});

/** A Blender-window frame around the viewport that tilts toward the cursor. */
function HeroWindow({
    reducedMotion,
    children,
}: {
    reducedMotion: boolean;
    children: React.ReactNode;
}) {
    const ref = React.useRef<HTMLDivElement | null>(null);
    const onMove = (event: React.PointerEvent<HTMLDivElement>) => {
        const el = ref.current;
        if (!el || reducedMotion || event.buttons) return;
        const rect = el.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        el.style.setProperty("--tilt-x", `${(-y * 3).toFixed(2)}deg`);
        el.style.setProperty("--tilt-y", `${(x * 4).toFixed(2)}deg`);
    };
    const onLeave = () => {
        ref.current?.style.setProperty("--tilt-x", "0deg");
        ref.current?.style.setProperty("--tilt-y", "0deg");
    };
    return (
        <div className="hero-window-stage hero-pop" style={{ "--reveal-delay": "80ms" } as React.CSSProperties}>
            <div ref={ref} className="hero-window" onPointerMove={onMove} onPointerLeave={onLeave}>
                {children}
            </div>
        </div>
    );
}

/** Speech bubble pinned above the robot's head. */
function RobotBubble({
    apiRef,
    ready,
    text,
}: {
    apiRef: React.RefObject<HeroViewportHandle | null>;
    ready: boolean;
    text: string | null;
}) {
    const ref = React.useRef<HTMLDivElement | null>(null);
    React.useEffect(() => {
        if (!ready || !text) return;
        let raf = 0;
        const loop = () => {
            raf = requestAnimationFrame(loop);
            const anchor = apiRef.current?.getRobotAnchor();
            const el = ref.current;
            if (!el) return;
            if (!anchor) {
                el.style.opacity = "0";
                return;
            }
            el.style.opacity = "";
            // Keep the bubble (about 36px tall) inside the viewport's top edge.
            const y = Math.max(46, anchor.y);
            el.style.transform = `translate(${anchor.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [apiRef, ready, text]);
    if (!ready || !text) return null;
    return (
        <div ref={ref} className="robot-bubble" aria-hidden="true">
            <span key={text} className="robot-bubble-inner">
                {text}
            </span>
        </div>
    );
}

/** Blender-style timeline: play/pause, action name, keyframes, scrubbable playhead. */
function HeroTimeline({
    apiRef,
    ready,
}: {
    apiRef: React.RefObject<HeroViewportHandle | null>;
    ready: boolean;
}) {
    const trackRef = React.useRef<HTMLDivElement | null>(null);
    const headRef = React.useRef<HTMLDivElement | null>(null);
    const frameRef = React.useRef<HTMLSpanElement | null>(null);
    const [clip, setClip] = React.useState<{ name: string; duration: number } | null>(null);
    const [playing, setPlaying] = React.useState(true);
    const scrubbing = React.useRef(false);

    React.useEffect(() => {
        if (!ready) return;
        let raf = 0;
        let lastName = "";
        let lastPlaying = true;
        const loop = () => {
            raf = requestAnimationFrame(loop);
            const state = apiRef.current?.getTimeline();
            if (!state) return;
            if (state.name !== lastName) {
                lastName = state.name;
                setClip({ name: state.name, duration: state.duration });
            }
            if (state.playing !== lastPlaying) {
                lastPlaying = state.playing;
                setPlaying(state.playing);
            }
            const progress = state.duration > 0 ? state.time / state.duration : 0;
            if (headRef.current) headRef.current.style.left = `${(progress * 100).toFixed(2)}%`;
            if (frameRef.current) frameRef.current.textContent = String(Math.round(state.time * 24));
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [apiRef, ready]);

    const scrubTo = (clientX: number) => {
        const track = trackRef.current;
        if (!track) return;
        const rect = track.getBoundingClientRect();
        apiRef.current?.scrub((clientX - rect.left) / rect.width);
    };

    const keyCount = clip ? Math.max(2, Math.round(clip.duration / 0.5) + 1) : 0;
    const keyframes = Array.from({ length: keyCount }, (_, index) => index / Math.max(1, keyCount - 1));
    const totalFrames = clip ? Math.round(clip.duration * 24) : 0;

    return (
        <div className={cnReady("hero-timeline", !ready && "is-loading")}>
            <button
                type="button"
                className="hero-timeline-play"
                aria-label={playing ? "Pause animation" : "Play animation"}
                onClick={() => apiRef.current?.setPlaying(!playing)}
                disabled={!ready}
            >
                {playing ? <Pause className="size-3" /> : <Play className="size-3" />}
            </button>
            <span key={clip?.name} className="hero-timeline-action">
                {clip?.name ?? "Idle"}
            </span>
            <div
                ref={trackRef}
                className="hero-timeline-track"
                role="slider"
                aria-label="Scrub the robot animation"
                aria-valuemin={0}
                aria-valuemax={totalFrames}
                tabIndex={ready ? 0 : -1}
                onPointerDown={(event) => {
                    scrubbing.current = true;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    scrubTo(event.clientX);
                }}
                onPointerMove={(event) => {
                    if (scrubbing.current) scrubTo(event.clientX);
                }}
                onPointerUp={() => {
                    scrubbing.current = false;
                }}
                onKeyDown={(event) => {
                    if (event.key === " " || event.key === "Enter") {
                        event.preventDefault();
                        apiRef.current?.setPlaying(!playing);
                    }
                }}
            >
                <div className="hero-timeline-ruler" aria-hidden="true" />
                {keyframes.map((position, index) => (
                    <span
                        key={`${clip?.name}-${index}`}
                        className="hero-timeline-key"
                        style={{ left: `${position * 100}%`, "--i": index } as React.CSSProperties}
                        aria-hidden="true"
                    />
                ))}
                <div ref={headRef} className="hero-timeline-head" aria-hidden="true">
                    <span ref={frameRef} className="hero-timeline-frame">
                        0
                    </span>
                </div>
            </div>
            <span className="hero-timeline-end" aria-hidden="true">
                {totalFrames}
            </span>
        </div>
    );
}

function cnReady(...classes: Array<string | false | undefined>) {
    return classes.filter(Boolean).join(" ");
}

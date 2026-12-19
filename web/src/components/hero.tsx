import { useEffect, useRef, type CSSProperties } from "react";
import type { LandingCopy } from "@/lib/landing-copy";

interface HeroProps {
  landing: LandingCopy;
  totalCount: number;
  categoriesCount: number;
}

export function Hero({ landing, totalCount, categoriesCount }: HeroProps) {
  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;

    const update = () => {
      raf = 0;
      if (reduceMotion.matches) {
        el.style.removeProperty("--hero-art-fade");
        el.style.removeProperty("--hero-copy-fade");
        el.style.removeProperty("--hero-art-shift");
        return;
      }
      const progress = Math.min(1, Math.max(0, window.scrollY / 320));
      el.style.setProperty("--hero-art-fade", (1 - progress * 0.94).toFixed(3));
      el.style.setProperty("--hero-copy-fade", (1 - progress * 0.36).toFixed(3));
      el.style.setProperty("--hero-art-shift", `${(progress * 34).toFixed(1)}px`);
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reduceMotion.addEventListener("change", update);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduceMotion.removeEventListener("change", update);
    };
  }, []);

  const title = landing.heroTitle.trim();
  const titleBody = title.endsWith(".") ? title.slice(0, -1) : title;
  const titleParts = titleBody.split(/(Blender)/g);

  return (
    <section
      ref={heroRef}
      aria-labelledby="hero-title"
      className="hero-canopy relative w-full"
    >
      {/* Clay artwork and flat colour shapes live directly in the page. */}
      <div
        aria-hidden="true"
        className="hero-art-layer pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="hero-art-disc absolute -right-24 bottom-[-285px] size-[560px] sm:-right-8 sm:bottom-[-300px] sm:size-[580px] lg:right-[1%] xl:right-[6%] xl:size-[560px] 2xl:right-[9%]" />
        <div className="hero-art-disc--small absolute right-[38%] top-[15%] hidden size-5 xl:block" />

        <div className="hero-art-stage absolute -right-10 bottom-[-24px] w-[250px] origin-bottom-right opacity-[0.16] sm:-right-14 sm:bottom-[-18px] sm:w-[300px] sm:opacity-30 md:w-[350px] lg:right-0 lg:w-[390px] lg:opacity-55 xl:right-[3.5%] xl:w-[clamp(380px,32vw,460px)] xl:opacity-100">
          <div className="hero-orbit absolute right-[9%] top-[13%] aspect-square w-[88%] rounded-full" />
          <div className="hero-orbit hero-orbit--wide absolute -right-[5%] top-[2%] aspect-square w-full rounded-full" />

          <span className="hero-mote right-[10%] top-[22%] size-2.5" />
          <span className="hero-mote bottom-[18%] left-[10%] hidden size-5 sm:block" />
          <span className="hero-mote right-[4%] top-[47%] hidden size-1.5 xl:block" />

          <div className="hero-float hero-float--rocket absolute -left-2 top-[2%] w-[112px] xl:w-[136px]">
            <img
              src="/art/hero-rocket.webp"
              alt=""
              width={410}
              height={339}
              className="h-auto w-full"
            />
          </div>

          <div className="hero-float relative ml-auto w-full">
            <img
              src="/art/hero-explorer.webp"
              alt=""
              width={507}
              height={396}
              fetchPriority="high"
              className="h-auto w-full"
            />
          </div>
        </div>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 pb-9 pt-7 sm:px-8 sm:pb-10 sm:pt-8 lg:px-10 lg:pb-10 lg:pt-9">
        <div className="hero-copy-layer max-w-[820px]">
          <p
            className="hero-reveal hero-eyebrow flex items-center gap-3 text-[10.5px] font-bold uppercase tracking-[0.17em] sm:text-[11px]"
            style={{ "--reveal-delay": "0ms" } as CSSProperties}
          >
            <span className="hero-eyebrow-rule" aria-hidden="true" />
            {landing.heroEyebrow}
          </p>

          <h1
            id="hero-title"
            className="hero-reveal hero-title mt-3 max-w-[820px] font-editorial text-[clamp(36px,4.6vw,66px)] font-extrabold leading-[0.95] tracking-[-0.048em]"
            style={{ "--reveal-delay": "60ms" } as CSSProperties}
          >
            {titleParts.map((part, index) =>
              part === "Blender" ? (
                <span
                  key={index}
                  className="hero-title-highlight relative inline-block whitespace-nowrap"
                >
                  {part}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 200 14"
                    preserveAspectRatio="none"
                    className="hero-title-underline absolute -bottom-1 left-0 h-[0.16em] w-full sm:-bottom-1.5"
                  >
                    <path
                      d="M4 9C44 3 90 2 130 6c24 2 45 2 66-2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              ) : (
                <span key={index}>{part}</span>
              )
            )}
            {title.endsWith(".") && <span className="hero-title-dot">.</span>}
          </h1>

          <p
            className="hero-reveal hero-subtitle mt-4 max-w-[570px] text-[15px] font-medium leading-[1.62] sm:text-[17px] sm:leading-7"
            style={{ "--reveal-delay": "120ms" } as CSSProperties}
          >
            {landing.heroSubtitle}
          </p>

          <p
            className="hero-reveal hero-meta mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold"
            style={{ "--reveal-delay": "180ms" } as CSSProperties}
          >
            <span>{landing.resourcesCount(totalCount)}</span>
            <span aria-hidden="true" className="hero-meta-dot">·</span>
            <span>{landing.categoriesCount(categoriesCount)}</span>
          </p>
        </div>
      </div>
    </section>
  );
}

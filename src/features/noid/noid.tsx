"use client";

import { type UIEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BackButton } from "@/components/back-button";
import { Lightbox, type LightboxImage } from "@/components/lightbox";
import { usePageReady } from "@/components/navigation";
import { SceneGrade } from "@/components/scene-grade";
import { Toolbox } from "@/components/toolbox";
import { noidContent, publishedMediaPath } from "@/lib/content";
import { getDevice } from "@/lib/render/device";
import { rgb } from "@/lib/toolbox/schema";
import { useSettings } from "@/lib/toolbox/settings";
import { Film, FILM_POSTER_SMALL, type FilmHandle } from "./film";
import { ProcessNavigator } from "./process-navigator";
import { FONT_STACKS, noidGrade, noidSchema, noidSettings, noidToolbox } from "./settings";
import "./noid.css";

const HERO_FOLDER = "/images/projects/projects/noid";
/** The three renders the hero cycles through: the full file for the lightbox, smaller copies for the page. */
const HEROES = ["hero", "hero2", "hero3"].map((name) => ({
  full: publishedMediaPath(`${HERO_FOLDER}/${name}.webp`),
  src: `${HERO_FOLDER}/${name}-2160.webp`,
  srcSet: `${HERO_FOLDER}/${name}-1080.webp 1080w, ${HERO_FOLDER}/${name}-2160.webp 2160w, ${HERO_FOLDER}/${name}.webp 4310w`,
}));
const LOGO = "/assets/projects/noid/Logo.svg";
const steps = noidContent.steps;

/** What the lightbox is showing: the hero render, or one image of a process step. */
type Viewing = { step: number; image: number } | "hero";

/** Perceived lightness below which the page switches to its light-on-dark colours. */
function isDark(hex: string) {
  const [r, g, b] = rgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b < 0.45;
}

/**
 * The NOID case study: the film, then a white page with the tagline over the
 * hero render, the project description, the design process navigator and a
 * closing note. The page scrolls inside its own frame so the header, the
 * film and the navigator's info panel can stay fixed to the screen.
 */
export function Noid({ className }: { className?: string }) {
  const settings = useSettings(noidSettings);
  const root = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const film = useRef<FilmHandle>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heroTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reachedEnd = useRef(false);
  // Until the visitor opens or closes it, the film follows the "open with the film" setting.
  const [filmChoice, setFilmChoice] = useState<boolean | null>(null);
  const [posterLoaded, setPosterLoaded] = useState(false);
  const [heroLoaded, setHeroLoaded] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [hero, setHero] = useState(0);
  const [heroEntering, setHeroEntering] = useState(false);
  const [viewing, setViewing] = useState<Viewing | null>(null);
  const [closing, setClosing] = useState(false);

  const { page, layout, film: filmSettings, lightbox, lightboxTransition } = settings;
  const filmOpen = filmChoice ?? filmSettings.openOnArrival;
  const pillShown = !filmOpen && atTop;
  const viewedStep = viewing !== null && viewing !== "hero" ? viewing.step : -1;

  usePageReady(filmOpen ? posterLoaded : heroLoaded);

  // The header's height places the navigator's info panel; the frame's height is the page's "100vh".
  useEffect(() => {
    const frame = scroller.current;
    const bar = header.current;
    if (!frame || !bar) return;
    const observer = new ResizeObserver(() => {
      root.current?.style.setProperty("--noid-header-height", `${bar.offsetHeight}px`);
      root.current?.style.setProperty("--noid-view-height", `${frame.clientHeight}px`);
    });
    observer.observe(frame);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  // Arrow keys, Space and Page Down scroll whatever has focus, so the page's frame takes it once it is usable.
  useEffect(() => {
    if (!filmOpen) scroller.current?.focus({ preventScroll: true });
  }, [filmOpen]);

  useEffect(
    () => () => {
      clearTimeout(closeTimer.current);
      clearTimeout(heroTimer.current);
      heroTimer.current = undefined;
      setHeroEntering(false);
      setViewing(null);
      setClosing(false);
    },
    [],
  );

  function openFilm() {
    setFilmChoice(true);
    film.current?.play();
  }

  /** Show the next hero render: it arrives quickly while the old one fades at the toolbox's pace. */
  function cycleHero() {
    if (heroTimer.current) return;
    setHero((current) => (current + 1) % HEROES.length);
    setHeroEntering(true);
    heroTimer.current = setTimeout(() => {
      heroTimer.current = undefined;
      setHeroEntering(false);
    }, layout.heroFadeMs);
  }

  function onScroll(event: UIEvent<HTMLDivElement>) {
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    setAtTop(scrollTop < 10);
    if (scrollTop > scrollHeight - clientHeight - 100) reachedEnd.current = true;
    // Coming back up after reading to the end is rewarded with a different render.
    if (reachedEnd.current && scrollTop < 400) {
      reachedEnd.current = false;
      if (layout.heroCycle) cycleHero();
    }
  }

  function backToTop() {
    reachedEnd.current = true;
    scroller.current?.scrollTo({ top: 0, behavior: "auto" });
  }

  /** Fade the lightbox out before unmounting it, as the original did. */
  function closeLightbox() {
    setClosing(true);
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(
      () => {
        setViewing(null);
        setClosing(false);
      },
      getDevice().reducedMotion ? 0 : lightboxTransition.fadeOutMs,
    );
  }

  function view(next: Viewing) {
    clearTimeout(closeTimer.current);
    setClosing(false);
    setViewing(next);
  }

  const step = steps[viewedStep];
  const images: LightboxImage[] =
    viewing === "hero"
      ? [{ src: HEROES[hero].full, alt: "NOID hero image" }]
      : (step?.groups.flatMap((group) =>
          group.images.map((src) => ({ src, description: group.description, secondaryDescription: step.description })),
        ) ?? []);

  // The shared lightbox owns its type scale; the page's sizes are applied relative to their defaults.
  const sizes = noidSchema.lightbox.controls;
  const profile = useSyncExternalStore(noidSettings.subscribe, noidSettings.profile, () => "desktop" as const);
  const titleDefault = (profile === "mobile" ? sizes.titleSize.mobile : undefined) ?? sizes.titleSize.value;

  return (
    <main
      ref={root}
      className={`noid ${className ?? ""}`}
      data-dark={isDark(page.background)}
      data-lightbox-closing={closing}
      style={{
        "--noid-bg": page.background,
        "--noid-text": page.textColor,
        "--noid-muted": page.mutedColor,
        "--noid-display-font": FONT_STACKS[page.displayFont],
        "--noid-body-font": FONT_STACKS[page.bodyFont],
        "--noid-header-opacity": page.headerOpacity,
        "--noid-header-fade": `${page.headerFade}px`,
        "--noid-logo-height": `${page.logoHeight}px`,
        "--noid-tagline-size": `${page.taglineSize}rem`,
        "--noid-tagline-weight": page.taglineWeight,
        "--noid-tagline-stroke": `${page.taglineStroke}px`,
        "--noid-insight-size": `${page.insightSize}rem`,
        "--noid-insight-indent": `${page.insightIndent}rem`,
        "--noid-intro-width": `${layout.introMaxWidth}px`,
        "--noid-hero-overlap": `${layout.heroOverlap}px`,
        "--noid-hero-width": `${layout.heroMaxWidth}px`,
        "--noid-hero-fade": `${layout.heroFadeMs}ms`,
        "--noid-insight-width": `${layout.insightMaxWidth}px`,
        "--noid-insight-gap": `${layout.insightGap}px`,
        "--noid-closing-gap": `${layout.closingGap}px`,
        "--noid-gap-fade-start": `${layout.gapFadeStart}%`,
        "--noid-gap-fade-bleed": `${layout.gapFadeBleed}px`,
        "--noid-film-fade": `${filmSettings.fadeMs}ms`,
        "--noid-pill-width": `${filmSettings.pillWidth}px`,
        "--noid-lightbox-bg": lightbox.background,
        "--noid-lightbox-stage": lightbox.stageBackground,
        "--noid-lightbox-padding": `${lightbox.stagePadding}vw`,
        "--noid-lightbox-title-scale": lightbox.titleSize / titleDefault,
        "--noid-lightbox-body-scale": lightbox.bodySize / sizes.bodySize.value,
        "--noid-lightbox-in": `${lightboxTransition.fadeInMs}ms`,
        "--noid-lightbox-out": `${lightboxTransition.fadeOutMs}ms`,
      }}
    >
      <h1 className="sr-only">NOID: robotic humanoid design</h1>

      <SceneGrade settings={noidGrade} className="noid__scene">
        <Film
          ref={film}
          open={filmOpen}
          onClose={() => setFilmChoice(false)}
          onPosterLoad={() => setPosterLoaded(true)}
          controlsHideMs={filmSettings.controlsHideMs}
          dismissDistance={filmSettings.dismissDistance}
        />

        <div ref={scroller} className="noid__scroller" tabIndex={-1} inert={filmOpen} onScroll={onScroll}>
          <header ref={header} className="noid-header" data-hidden={filmOpen}>
            <div className="noid-header__row" data-compact={!pillShown}>
              <div className="noid-header__back">
                <BackButton href="/projects" />
              </div>
              <div className="noid-header__pill" data-shown={pillShown}>
                <button type="button" tabIndex={pillShown ? 0 : -1} aria-label="Play the NOID film" onClick={openFilm}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a 3 KB still standing in for the film */}
                  <img src={FILM_POSTER_SMALL} alt="" draggable={false} />
                  <span aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- an SVG wordmark, recoloured with a CSS filter */}
              <img src={LOGO} alt="NOID" className="noid-header__logo" draggable={false} />
            </div>
          </header>

          <div className="noid-main">
            <section className="noid-intro">
              {noidContent.intro && <span className="noid-intro__label">{noidContent.intro}</span>}
              <p className="noid-intro__tagline">{noidContent.tagline}</p>
            </section>

            <section className="noid-hero">
              <button
                type="button"
                className="noid-hero__frame"
                aria-label="View the NOID render full screen"
                onClick={() => view("hero")}
              >
                {HEROES.map((image, index) => (
                  // eslint-disable-next-line @next/next/no-img-element -- three stacked renders cross-faded by hand
                  <img
                    key={image.src}
                    ref={(element) => {
                      // A cached image may have finished loading before React attached onLoad.
                      if (index === 0 && element?.complete) setHeroLoaded(true);
                    }}
                    src={image.src}
                    srcSet={image.srcSet}
                    sizes="(max-width: 550px) 167vw, min(100vw, 2000px)"
                    width={4310}
                    height={7500}
                    alt={index === hero ? "The NOID humanoid robot, studio render" : ""}
                    draggable={false}
                    data-active={index === hero}
                    data-entering={heroEntering && index === hero}
                    data-lower={index === 1}
                    loading={index === 0 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? "high" : "auto"}
                    onLoad={index === 0 ? () => setHeroLoaded(true) : undefined}
                    onError={index === 0 ? () => setHeroLoaded(true) : undefined}
                  />
                ))}
              </button>
            </section>

            <div className="noid-gap noid-gap--before">
              <div className="noid-gap__fade" aria-hidden="true" />
              <section className="noid-insight">
                <p>{noidContent.description}</p>
              </section>
            </div>

            <section className="noid-process" aria-label="Design process">
              <ProcessNavigator scroller={scroller} steps={steps} expanded={closing ? -1 : viewedStep} onOpen={(index) => view({ step: index, image: 0 })} />
            </section>

            <div className="noid-gap noid-gap--after">
              <div className="noid-gap__fade" aria-hidden="true" />
              <section className="noid-insight">
                <p>{noidContent.closingDescription}</p>
              </section>
              {noidContent.footer && (
                <footer className="noid-footer">
                  <p>{noidContent.footer}</p>
                </footer>
              )}
              <button type="button" className="noid-top" aria-label="Back to top" onClick={backToTop}>
                <svg viewBox="0 0 100 30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="10,25 50,5 90,25" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </SceneGrade>

      <Toolbox title="NOID toolbox" settings={noidToolbox} />

      {viewing !== null && images.length > 0 && (
        <Lightbox
          key={viewing === "hero" ? "hero" : viewing.step}
          images={images}
          index={viewing === "hero" ? 0 : viewing.image}
          onIndexChange={(image) => viewing !== "hero" && setViewing({ step: viewing.step, image })}
          onClose={closeLightbox}
          title={viewing === "hero" ? "NOID" : (step?.title ?? "NOID")}
          displayFont={FONT_STACKS[page.displayFont]}
          bodyFont={FONT_STACKS[page.bodyFont]}
          panelWidth={lightbox.panelWidth}
          mobileStageHeight={lightbox.mobileStageHeight}
        />
      )}
    </main>
  );
}

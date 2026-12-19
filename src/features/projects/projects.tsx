"use client";

import { type CSSProperties, type MouseEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { useNavigation, usePageReady } from "@/components/navigation";
import { PageChrome } from "@/components/page-header";
import { SceneGrade } from "@/components/scene-grade";
import { type Project, visibleProjects } from "@/lib/content";
import { useScene } from "@/lib/render/use-scene";
import { useSettings } from "@/lib/toolbox/settings";
import { Carousel } from "./carousel";
import { frameFor, modeFor, type Size } from "./layout";
import { createScroller } from "./scroller";
import { RETURNING_KEY, recall, remember, SPOTLIGHT_KEY } from "./session";
import { DESCRIPTION_FONTS, projectsGrade, projectsSettings, projectsToolbox } from "./settings";
import { createProjectStarField } from "./star-backdrop";
import "./projects.css";

const SKY_BACKDROP = "/sky/default-sky-2k.webp";

function parseGlowRgb(color: string | undefined) {
  if (!color) return "139, 0, 0";
  const rgba = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgba) return `${rgba[1]}, ${rgba[2]}, ${rgba[3]}`;
  const hex = color.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = Number.parseInt(hex[1], 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }
  return "139, 0, 0";
}

function StarBackdrop({ opacity, tx, ty }: { opacity: number; tx: number; ty: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(canvas, createProjectStarField, { maxPixels: 1_500_000 });
  return (
    <canvas
      ref={canvas}
      className="projects-stage__stars"
      aria-hidden="true"
      style={{
        opacity,
        transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(1.04)`,
      }}
    />
  );
}

/** How long to wait for the first cover's clip before showing the page with its still instead. */
const READY_TIMEOUT_MS = 1500;

/** The titles on screen: the spotlight project's, and the one it replaced while that wipes away. */
type Titles = {
  spotlight: number;
  /** Counts spotlight changes, so the same project coming straight back is still a new entry. */
  serial: number;
  leaving: { index: number; serial: number } | null;
  since: number;
};

function Title({
  project,
  state,
  showDescription,
  onGone,
}: {
  project: Project;
  state: "initial" | "in" | "out";
  showDescription: boolean;
  onGone?: () => void;
}) {
  return (
    <div className="projects-info__entry" data-state={state} onAnimationEnd={onGone}>
      <h2 className="projects-info__title">{project.title}</h2>
      {showDescription && project.description && <p className="projects-info__description">{project.description}</p>}
      <p className="projects-info__year">{project.year}</p>
    </div>
  );
}

/** Everything that depends on the size of the screen: the carousel, its input handling and the title beside it. */
function Stage({ size, onReady }: { size: Size; onReady(): void }) {
  const settings = useSettings(projectsSettings);
  const { navigate } = useNavigation();
  const stage = useRef<HTMLDivElement>(null);
  const [scroller] = useState(() =>
    createScroller(visibleProjects.length, Number.parseInt(recall(SPOTLIGHT_KEY) ?? "", 10) || 0, () => {
      return projectsSettings.get().motion.smoothing;
    }),
  );
  const [returning] = useState(() => recall(RETURNING_KEY) === "true");
  const [titles, setTitles] = useState<Titles>(() => ({
    spotlight: scroller.spotlight,
    serial: 0,
    leaving: null,
    since: Number.NEGATIVE_INFINITY,
  }));
  // The first cover waits for the page to be revealed before it opens.
  const [playing, setPlaying] = useState(returning);
  const [shown, setShown] = useState(false);
  const [pointer, setPointer] = useState(() => ({ x: size.width * 0.45, y: size.height * 0.5 }));
  const pointerRaf = useRef<number | null>(null);
  const pendingPointer = useRef(pointer);
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);

  useEffect(() => {
    return () => {
      if (pointerRaf.current !== null) cancelAnimationFrame(pointerRaf.current);
    };
  }, []);

  const mode = modeFor(size);
  const frame = frameFor(size, mode);
  const arc = settings[mode];
  const widescreen = mode === "widescreen";

  useEffect(() => {
    remember(RETURNING_KEY, null);
    // A page kept from an earlier visit turns to whichever project was looked at since.
    const stored = Number.parseInt(recall(SPOTLIGHT_KEY) ?? "", 10);
    if (Number.isInteger(stored) && stored !== scroller.spotlight) scroller.goTo(stored);
    const unsubscribe = scroller.subscribe((spotlight) => {
      remember(SPOTLIGHT_KEY, String(spotlight));
      const now = performance.now();
      const { wipeDelay } = projectsSettings.get().title;
      setTitles((previous) => ({
        spotlight,
        serial: previous.serial + 1,
        // A title replaced before it had begun to appear has nothing to wipe away.
        leaving:
          now - previous.since < wipeDelay ? previous.leaving : { index: previous.spotlight, serial: previous.serial },
        since: now,
      }));
    });
    return () => {
      unsubscribe();
      scroller.stop();
    };
  }, [scroller]);

  // The page can be shown as soon as the first cover's clip is ready; a still stands in for it if it is slow.
  const show = useCallback(() => {
    setShown(true);
    onReady();
  }, [onReady]);

  useEffect(() => {
    const timer = setTimeout(show, READY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [show]);

  useEffect(() => {
    if (!shown || playing) return;
    const timer = setTimeout(() => setPlaying(true), projectsSettings.get().playback.intro);
    return () => clearTimeout(timer);
  }, [shown, playing]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    function onWheel(event: WheelEvent) {
      if (event.ctrlKey) return; // pinch-zoom on a trackpad
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? size.height : 1;
      // The arc-on-top arrangements also follow a sideways scroll.
      const delta = !widescreen && Math.abs(event.deltaX) > 0.5 ? event.deltaX : event.deltaY;
      scroller.nudge(-delta * unit * projectsSettings.get().motion.wheel * 0.001);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      // Arrow keys inside the toolbox belong to its sliders.
      if (event.target instanceof Element && event.target.closest("input, select, textarea, .toolbox")) return;
      // The keys do what the arrows on screen do: up is "next" when the arrows are stacked, as the next cover is above.
      const steps: Partial<Record<string, number>> = {
        ArrowRight: widescreen ? 1 : -1,
        ArrowLeft: widescreen ? -1 : 1,
        ArrowUp: widescreen ? 1 : -1,
        ArrowDown: widescreen ? -1 : 1,
      };
      const step = steps[event.key];
      if (step === undefined) return;
      event.preventDefault();
      scroller.step(step);
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      element.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [scroller, widescreen, size.height]);

  function onPointerDown(event: PointerEvent) {
    if (!event.isPrimary) return;
    swiped.current = false;
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  // A swipe along the arc (up and down in widescreen, sideways otherwise) moves one
  // project once it has travelled the swipe distance. Dragging on moves another
  // for every six times that, which is about how far apart the covers sit.
  function onPointerMove(event: PointerEvent) {
    pendingPointer.current = { x: event.clientX, y: event.clientY };
    if (pointerRaf.current === null) {
      pointerRaf.current = requestAnimationFrame(() => {
        pointerRaf.current = null;
        setPointer(pendingPointer.current);
      });
    }
    const start = swipe.current;
    if (!start || start.id !== event.pointerId) return;
    if (event.pointerType === "mouse" && event.buttons === 0) {
      swipe.current = null;
      return;
    }
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    const [along, across] = widescreen ? [y, x] : [x, y];
    const needed = settings.motion.swipe * (swiped.current ? 6 : 1);
    if (Math.abs(along) <= Math.abs(across) || Math.abs(along) < needed) return;
    scroller.step(along > 0 ? 1 : -1);
    swiped.current = true;
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function onPointerEnd() {
    swipe.current = null;
  }

  // The click that ends a swipe must not also select the cover under the finger.
  function onClickCapture(event: MouseEvent) {
    if (!swiped.current || event.detail === 0) return;
    swiped.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function open(project: Project) {
    remember(SPOTLIGHT_KEY, String(scroller.spotlight));
    remember(RETURNING_KEY, "true");
    navigate(`/projects/${project.slug}`);
  }

  const { fades, title, description, stage: stageCfg, texture, backdrop } = settings;
  const current = visibleProjects[titles.spotlight];
  const leaving = titles.leaving && visibleProjects[titles.leaving.index];
  const spotlightGlowRgb = parseGlowRgb(current?.glowColor);
  const lift = Math.max(0, Math.min(0.25, stageCfg.bgLift));
  const bgBase = `rgb(${Math.round(lift * 235)}, ${Math.round(lift * 235)}, ${Math.round(lift * 255)})`;
  const normX = size.width > 0 ? pointer.x / size.width - 0.5 : 0;
  const normY = size.height > 0 ? pointer.y / size.height - 0.5 : 0;
  const washTx = -normX * texture.parallax * 0.65;
  const washTy = (-normY * 0.45 + (titles.spotlight - 1) * 0.28) * texture.parallax;
  const stageStyle = {
    "--bg-base": bgBase,
    "--spotlight-glow-rgb": spotlightGlowRgb,
    "--spotlight-glow-solid": `rgb(${spotlightGlowRgb})`,
    "--focus-x-pct": `${arc.focusX * 100}%`,
    "--focus-y-pct": `${arc.focusY * 100}%`,
    "--room-wash": stageCfg.roomWash,
    "--wash-spread": stageCfg.washSpread,
    "--title-light": stageCfg.titleLight,
    "--title-tint": `${stageCfg.titleTint * 100}%`,
    "--floor-pool": stageCfg.floorPool,
    "--grain-opacity": texture.grain,
    "--grain-scale": 1 + texture.grainSize * 0.015,
    "--cursor-x": `${pointer.x}px`,
    "--cursor-y": `${pointer.y}px`,
    "--cursor-light": texture.cursorLight,
    "--cursor-radius": `${texture.cursorRadius}px`,
    "--wash-tx": `${washTx.toFixed(1)}px`,
    "--wash-ty": `${washTy.toFixed(1)}px`,
  } as CSSProperties;

  return (
    <div
      ref={stage}
      className="projects__stage"
      data-mode={mode}
      style={stageStyle}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClickCapture={onClickCapture}
    >
      <svg className="projects-stage__defs" aria-hidden="true">
        <defs>
          <filter id="projects-stage-grain" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency={Math.max(0.18, 0.78 / Math.max(0.5, texture.grainSize))}
              numOctaves={2}
              seed={7}
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {backdrop.skyboxEnabled && (
        <div
          className="projects-stage__sky"
          aria-hidden="true"
          style={{
            backgroundImage: `url(${SKY_BACKDROP})`,
            opacity: backdrop.skyboxOpacity,
            filter: `blur(${backdrop.skyboxBlur}px) brightness(${backdrop.skyboxBrightness})`,
          }}
        />
      )}

      {backdrop.starsEnabled && (
        <StarBackdrop
          opacity={backdrop.starsOpacity}
          tx={-normX * texture.parallax * 0.9}
          ty={(-normY * 0.6 + (titles.spotlight - 1) * 0.4) * texture.parallax}
        />
      )}

      <div className="projects-stage__wash" aria-hidden="true" />
      <div className="projects-stage__title-light" aria-hidden="true" />
      <div className="projects-stage__floor" aria-hidden="true" />
      <div className="projects-stage__cursor" aria-hidden="true" />
      <div className="projects-stage__grain" aria-hidden="true" />

      <div
        className="projects__frame"
        style={{
          width: frame.width,
          // Capped as the original's were (25vh up to 250px, 12vw up to 180px), in proportion.
          "--fade-height": `min(${fades.height}svh, ${fades.height * 10}px)`,
          "--fade-side": `min(${fades.side}vw, ${fades.side * 15}px)`,
          "--fade-strength": fades.enabled ? fades.strength : 0,
        }}
      >
        <Carousel
          projects={visibleProjects}
          spotlight={titles.spotlight}
          mode={mode}
          frame={frame}
          playing={playing}
          startOpen={returning}
          onStep={scroller.step}
          onSelect={scroller.goTo}
          onOpen={open}
          onLoaded={show}
          spotlightGlowRgb={spotlightGlowRgb}
        />

        <div className="projects__fade" data-edge="top" />
        <div className="projects__fade" data-edge="bottom" />
        {widescreen && <div className="projects__fade" data-edge="left" />}

        {current && (
          <aside
            className="projects-info"
            aria-live="polite"
            style={{
              "--info-width": `${Math.round(frame.width * arc.infoWidth)}px`,
              "--info-side": `${Math.round(frame.width * arc.infoSide)}px`,
              "--info-bottom": `${Math.round(frame.height * arc.infoBottom)}px`,
              "--focus-y": arc.focusY,
              "--title-scale": arc.titleScale,
              "--title-fade": title.fade,
              "--year-opacity": title.yearOpacity,
              "--year-tracking": `${title.yearTracking}em`,
              "--desc-font": DESCRIPTION_FONTS[description.font],
              "--desc-size": `${description.size}rem`,
              "--desc-weight": description.weight,
              "--desc-opacity": description.opacity,
              "--desc-tracking": `${description.tracking}em`,
              "--desc-leading": description.lineHeight,
              "--desc-gap": `${description.gap}px`,
              "--desc-max-width": `${description.maxWidth}ch`,
              "--wipe-in": `${title.wipeIn}ms`,
              "--wipe-delay": `${title.wipeDelay}ms`,
              "--wipe-out": `${title.wipeOut}ms`,
            }}
          >
            {leaving && titles.leaving && (
              <Title
                key={titles.leaving.serial}
                project={leaving}
                state="out"
                showDescription={description.visible}
                onGone={() => setTitles((previous) => ({ ...previous, leaving: null }))}
              />
            )}
            <Title key={titles.serial} project={current} state={titles.serial === 0 ? "initial" : "in"} showDescription={description.visible} />
          </aside>
        )}
      </div>
    </div>
  );
}

/**
 * /projects: a wheel of glass discs, one per project, on an arc. The project
 * in the spotlight opens to face the viewer with its title beside it; wheel,
 * arrow keys, a swipe, the on-screen arrows or a click on another cover turn
 * the wheel, and activating the spotlight cover opens the project.
 */
export function Projects() {
  const viewport = useRef<HTMLDivElement>(null);
  // Unknown until measured in the browser; the carousel is laid out in pixels, so it waits for this.
  const [size, setSize] = useState<Size | null>(null);
  const [ready, setReady] = useState(visibleProjects.length === 0);

  const markReady = useCallback(() => setReady(true), []);

  usePageReady(ready);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = element;
      if (width > 0 && height > 0) setSize((previous) => (previous?.width === width && previous.height === height ? previous : { width, height }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <main className="projects">
      <PageChrome toolboxTitle="Projects toolbox" settings={projectsToolbox} title="projects" />
      <SceneGrade settings={projectsGrade} className="projects__scene">
        <div ref={viewport} className="projects__viewport">
          {size && visibleProjects.length > 0 && <Stage size={size} onReady={markReady} />}
        </div>
      </SceneGrade>
    </main>
  );
}

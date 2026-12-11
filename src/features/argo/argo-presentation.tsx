"use client";

import { useSearchParams } from "next/navigation";
import {
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { SiteLink, useNavigation } from "@/components/navigation";
import { argoNavigationContent } from "@/lib/content";
import { useDevice } from "@/lib/render/device";
import { ticker } from "@/lib/render/ticker";
import { rgb } from "@/lib/toolbox/schema";
import { useSettings } from "@/lib/toolbox/settings";
import { argoSettings, STATEMENTS } from "./settings";
import { setStage } from "./world/stage";

const LOGO = "/assets/projects/argo/argologo.svg";
const LAST_SLIDE = 3;
/** Each slide's own fade-in and fade-out, in ms, before the toolbox's multiplier. */
const FADE_IN = [700, 620, 620, 720];
const FADE_OUT = [420, 420, 420, 380];
/** Keys that page through the slides, unless focus is in a control that uses them itself. */
const FORWARD_KEYS = ["ArrowDown", "ArrowRight", "PageDown", " "];
const BACK_KEYS = ["ArrowUp", "ArrowLeft", "PageUp"];
const OWN_KEYS = ".toolbox, .toolbox-trigger, input, select, textarea, button, a, dialog, [contenteditable]";

const sections = argoNavigationContent.sections;
const noSubscription = () => () => {};
const clampSlide = (value: number) => Math.max(0, Math.min(LAST_SLIDE, Math.trunc(value)));

/** The slide an address asks for: `?slide=2`, or the older `#slide-2` and `#2`. */
function slideFromAddress(query: string | null, hash: string) {
  if (query !== null && query !== "" && !Number.isNaN(Number(query))) return clampSlide(Number(query));
  const fromHash = hash.match(/^#(?:slide-)?([0-3])$/);
  return fromHash ? Number(fromHash[1]) : 0;
}

/**
 * The ARGO hub: four full-screen slides in front of the hull. The logo, two
 * statements, then the three sections as columns of light. The wheel, a
 * vertical swipe and the arrow keys move between slides; dragging tugs the
 * hull. The slide is kept in the address so the sections' back star returns
 * to the last one.
 */
export function ArgoPresentation() {
  const { navigate } = useNavigation();
  const settings = useSettings(argoSettings);
  const { quality, reducedMotion } = useDevice();
  const query = useSearchParams().get("slide");
  const hash = useSyncExternalStore(
    noSubscription,
    () => window.location.hash,
    () => "",
  );
  // What the visitor moved to, and the slide still fading out behind it. The address decides until
  // they move, and again if it changes to something this move did not write (the back button, say).
  const [lastMove, setMoved] = useState<{ slide: number; previous: number | null; from: string | null } | null>(null);
  const [opening, setOpening] = useState(false);
  const written = (target: number) => (target === 0 ? null : String(target));
  const moved = lastMove && (query === written(lastMove.slide) || query === lastMove.from) ? lastMove : null;
  const slide = moved?.slide ?? slideFromAddress(query, hash);
  const previous = moved?.previous ?? null;
  const isLast = slide === LAST_SLIDE;

  const root = useRef<HTMLDivElement>(null);
  const blurLayer = useRef<HTMLDivElement>(null);
  const blur = useRef({ value: 0, animating: false });
  const locked = useRef(false);
  const wheel = useRef({ distance: 0, reset: 0 });
  const drag = useRef<{ x: number; y: number; tugging: boolean } | null>(null);
  const swiped = useRef(false);
  const timers = useRef<number[]>([]);

  const { hero, statements, columns, timing } = settings;

  function move(direction: number) {
    if (locked.current || opening) return;
    const next = clampSlide(slide + direction);
    if (next === slide) return;
    setMoved({ slide: next, previous: slide, from: query });
    const address = new URL(window.location.href);
    if (next === 0) address.searchParams.delete("slide");
    else address.searchParams.set("slide", String(next));
    address.hash = "";
    window.history.replaceState(null, "", address);
    locked.current = true;
    timers.current.push(
      window.setTimeout(() => (locked.current = false), reducedMotion ? 0 : timing.lock),
      window.setTimeout(
        () => setMoved((current) => (current?.slide === next ? { ...current, previous: null } : current)),
        reducedMotion ? 0 : FADE_OUT[slide] * timing.fade,
      ),
    );
  }

  const onWheel = useEffectEvent((event: WheelEvent) => {
    if (event.ctrlKey) return;
    event.preventDefault();
    const state = wheel.current;
    state.distance += event.deltaY;
    window.clearTimeout(state.reset);
    state.reset = window.setTimeout(() => (state.distance = 0), 160);
    if (Math.abs(state.distance) < 42) return;
    move(state.distance > 0 ? 1 : -1);
    state.distance = 0;
  });

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || (event.target instanceof Element && event.target.closest(OWN_KEYS))) return;
    const direction = FORWARD_KEYS.includes(event.key) ? 1 : BACK_KEYS.includes(event.key) ? -1 : 0;
    if (direction === 0) return;
    event.preventDefault();
    move(direction);
  });

  useEffect(() => {
    const element = root.current;
    const pending = timers.current;
    const scroll = wheel.current;
    locked.current = false;
    swiped.current = false;
    // React's wheel listener is passive, and a slide change must stop the page from scrolling.
    const handleWheel = (event: WheelEvent) => onWheel(event);
    const handleKeyDown = (event: KeyboardEvent) => onKeyDown(event);
    element?.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      element?.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(scroll.reset);
      scroll.distance = 0;
      pending.splice(0).forEach((timer) => window.clearTimeout(timer));
      setOpening(false);
    };
  }, []);

  // The world follows the slides: on the last one the hull dims and the lights come on.
  useEffect(() => {
    setStage(isLast ? { lastSlide: true, tugX: 0, tugY: 0 } : { lastSlide: false });
    return () => setStage({ lastSlide: false, hoveredColumn: -1, tugX: 0, tugY: 0 });
  }, [isLast]);

  // The last slide's blur ramps in (and back out) on the blur radius itself, with a smoothstep.
  useEffect(() => {
    const layer = blurLayer.current;
    if (!layer) return;
    const state = blur.current;
    const { blur: radius, blurTransitionMs, blurOutMs } = argoSettings.get().columns;
    const from = state.value;
    const to = isLast ? radius : 0;
    if (quality === "low" || reducedMotion) {
      state.value = to;
      layer.hidden = !isLast;
      layer.style.setProperty("--columns-blur", String(to) + "px");
      return;
    }
    const duration = isLast ? blurTransitionMs : blurOutMs;
    if (from === to) return;
    let start: number | null = null;
    layer.hidden = false;
    state.animating = true;
    const stop = ticker.add("argo-columns-blur", ({ timestamp }) => {
      start ??= timestamp;
      const progress = duration <= 0 ? 1 : Math.min(1, (timestamp - start) / duration);
      state.value = from + (to - from) * progress * progress * (3 - 2 * progress);
      layer.style.setProperty("--columns-blur", `${state.value}px`);
      if (progress < 1) return;
      state.animating = false;
      layer.hidden = to === 0;
      return false;
    });
    return () => {
      state.animating = false;
      stop();
    };
  }, [isLast, quality, reducedMotion]);

  // A new radius from the toolbox applies at once when no ramp is running.
  useEffect(() => {
    const state = blur.current;
    if (!isLast || state.animating) return;
    state.value = columns.blur;
    blurLayer.current?.style.setProperty("--columns-blur", `${columns.blur}px`);
  }, [columns.blur, isLast]);

  function releaseTug() {
    drag.current = null;
    setStage({ tugX: 0, tugY: 0 });
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    swiped.current = false;
    const tugging = !isLast && (event.pointerType !== "mouse" || event.button === 0);
    drag.current = { x: event.clientX, y: event.clientY, tugging };
    if (tugging) event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent) {
    const start = drag.current;
    if (!start?.tugging) return;
    setStage({
      tugX: Math.max(-1, Math.min(1, ((event.clientX - start.x) / Math.max(window.innerWidth, 1)) * 2.2)),
      tugY: Math.max(-1, Math.min(1, ((event.clientY - start.y) / Math.max(window.innerHeight, 1)) * 2.2)),
    });
  }

  function onPointerUp(event: PointerEvent) {
    const start = drag.current;
    releaseTug();
    if (!start) return;
    const distance = start.y - event.clientY;
    if (Math.abs(distance) <= timing.swipe || Math.abs(distance) < Math.abs(event.clientX - start.x)) return;
    // A swipe that ends on a section link is not a click on it.
    swiped.current = true;
    move(distance > 0 ? 1 : -1);
  }

  function openSection(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (opening || (event.detail > 0 && swiped.current)) return;
    setOpening(true);
    setStage({ hoveredColumn: -1, openingSection: true });
    // The address changes only once this slide has finished leaving, so the
    // outgoing and incoming pages never share the scene.
    timers.current.push(window.setTimeout(() => navigate(href), reducedMotion ? 0 : timing.leave));
  }

  const fadeStyle = (index: number) => ({
    "--slide-in": `${FADE_IN[index] * timing.fade}ms`,
    "--slide-out": `${FADE_OUT[index] * timing.fade}ms`,
  });
  // A slide that was moved to fades in; the one the page opened on is simply there.
  const state = (index: number) => (index === previous ? "leaving" : moved ? "entering" : "resting");
  const shows = (index: number) => index === slide || index === previous;

  return (
    <div
      ref={root}
      className="argo-hub"
      data-quality={quality}
      data-tuggable={!isLast}
      data-opening={opening}
      role="region"
      aria-roledescription="carousel"
      aria-label="ARGO project presentation"
      style={{ "--leave": `${timing.leave}ms` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={releaseTug}
    >
      <h1 className="sr-only">{argoNavigationContent.title}</h1>

      {/* Outside the slides, so no fading ancestor ever isolates it from the scene it blurs. */}
      <div
        ref={blurLayer}
        className="argo-hub__blur"
        hidden
        aria-hidden="true"
        style={{ "--columns-fade": `${columns.edgeFade}%`, "--columns-blur-base-factor": columns.blurBaseFactor }}
      >
        <div className="argo-hub__blur-base" />
        <div className="argo-hub__blur-edge" />
      </div>

      {shows(0) && (
        <section
          className="argo-slide argo-slide--hero"
          data-state={state(0)}
          style={{
            ...fadeStyle(0),
            transform: `translate(${hero.posX}vw, ${hero.posY}svh)`,
            "--title-size": hero.titleSize,
            "--title-max": `${hero.maxWidth}vw`,
            "--title-max-height": `${hero.maxHeight}svh`,
          }}
        >
          <div
            className="argo-logo"
            role="img"
            aria-label={argoNavigationContent.title}
            style={{
              "--frost-transparency": hero.frostTransparency,
              "--frost-blur": `${hero.frostBlur}px`,
              "--frost-color": `rgb(${rgb(hero.frostTint).map((channel) => Math.round(channel * 255)).join(" ")} / ${hero.frostOpacity})`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- an SVG that is also used as the frost's CSS mask */}
            <img className="argo-logo__base" src={LOGO} alt="" draggable={false} />
            <div className="argo-logo__frost" />
          </div>
        </section>
      )}

      {[1, 2].map(
        (index) =>
          shows(index) && (
            <section
              key={index}
              className="argo-slide argo-slide--statement"
              data-state={state(index)}
              style={{
                ...fadeStyle(index),
                transform:
                  index === 1
                    ? `translate(${statements.s1PosX}vw, ${statements.s1PosY}svh)`
                    : `translate(${statements.s2PosX}vw, ${statements.s2PosY}svh)`,
                "--statement-width": index === 1 ? statements.s1Width : statements.s2Width,
                "--statement-size": index === 1 ? statements.s1Size : statements.s2Size,
                "--statement-min": `${statements.minSize}rem`,
                "--statement-leading": statements.lineHeight,
                "--statement-opacity": statements.opacity,
              }}
            >
              <p className="argo-statement">{index === 1 ? STATEMENTS[statements.first] : argoNavigationContent.statement}</p>
            </section>
          ),
      )}

      {shows(LAST_SLIDE) && (
        <section className="argo-slide" data-state={state(LAST_SLIDE)} style={fadeStyle(LAST_SLIDE)}>
          <nav
            className="argo-columns"
            aria-label="ARGO sections"
            style={{
              "--column-text-width": `${columns.width}%`,
              "--column-text-size": columns.size,
              "--column-text-min": `${columns.minSize}rem`,
              "--label-delay": `${columns.labelDelay}ms`,
              "--label-stagger": `${columns.labelStagger}ms`,
              "--label-fade": `${columns.labelFade}ms`,
            }}
          >
            {sections.map((section, index) => (
              <SiteLink
                key={section.href}
                href={section.href}
                style={{ "--index": index }}
                onClick={(event) => openSection(event, section.href)}
                onPointerEnter={() => setStage({ hoveredColumn: index })}
                onPointerLeave={() => setStage({ hoveredColumn: -1 })}
                onFocus={() => setStage({ hoveredColumn: index })}
                onBlur={() => setStage({ hoveredColumn: -1 })}
              >
                <span>{section.title}</span>
              </SiteLink>
            ))}
          </nav>
        </section>
      )}
    </div>
  );
}

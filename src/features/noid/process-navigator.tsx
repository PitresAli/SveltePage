"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { NoidStep } from "@/lib/content";
import { useDevice } from "@/lib/render/device";
import { useSettings } from "@/lib/toolbox/settings";
import { computeLayout, progressOf, STACK_WIDTH } from "./layout";
import { createNavigator, INITIAL_STATE, type Navigator } from "./navigator";
import { noidSettings } from "./settings";

/** A sideways touch movement this long (px) moves one step. */
const SWIPE_DISTANCE = 48;

/**
 * The design process as a stack of slanted glass cells. Scrolling through the
 * tall track moves the focus from step to step; the focused cell opens up and
 * its title and description appear beside it. Clicking or tapping a cell goes
 * to it and opens its gallery; a sideways swipe or the arrow keys step through.
 */
export function ProcessNavigator({
  scroller,
  steps,
  expanded,
  onOpen,
}: {
  /** The page's scrolling element. */
  scroller: RefObject<HTMLElement | null>;
  steps: readonly NoidStep[];
  /** The step whose gallery is open, or -1. */
  expanded: number;
  onOpen: (step: number) => void;
}) {
  const settings = useSettings(noidSettings);
  const device = useDevice();
  const gradientId = useId();
  const [state, setState] = useState(INITIAL_STATE);
  const [glassLost, setGlassLost] = useState(false);
  const [focused, setFocused] = useState(-1);
  const navigator = useRef<Navigator | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const outlines = useRef<SVGPathElement[]>([]);
  const flats = useRef<HTMLDivElement[]>([]);
  const buttons = useRef<HTMLButtonElement[]>([]);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const { geometry, scroll, info, rendering } = settings;
  const flat = glassLost || rendering.renderer === "flat";
  const count = steps.length;
  const layout = useMemo(
    () => computeLayout({ ...geometry, decay: scroll.decay }, count),
    [geometry, scroll.decay, count],
  );
  const distance = layout.height * scroll.scrollMultiplier;
  const stackHeight = layout.height + layout.pad * 2;
  const active = state.hovered !== -1 ? state.hovered : state.selected;
  const step = steps[state.selected];

  const open = useEffectEvent(onOpen);

  useEffect(() => {
    const elements = { scroller: scroller.current, wrap: wrap.current, viewport: viewport.current, stack: stack.current };
    if (!elements.scroller || !elements.wrap || !elements.viewport || !elements.stack) return;
    const created = createNavigator(
      {
        scroller: elements.scroller,
        wrap: elements.wrap,
        viewport: elements.viewport,
        stack: elements.stack,
        outlines: outlines.current,
        glass: flat ? null : glass.current,
        flats: flat ? flats.current : [],
      },
      steps.map((item) => item.cell.image),
      { onState: setState, onOpen: open, onGlassLost: () => setGlassLost(true) },
    );
    navigator.current = created;
    return () => {
      created.dispose();
      navigator.current = null;
    };
  }, [flat, scroller, steps]);

  useEffect(() => {
    navigator.current?.setExpanded(expanded);
  }, [expanded, flat]);

  function onPointerMove(event: PointerEvent) {
    if (event.pointerType === "mouse") navigator.current?.pointer({ x: event.clientX, y: event.clientY });
  }

  function onPointerDown(event: PointerEvent) {
    swiped.current = false;
    swipe.current = event.pointerType === "mouse" ? null : { x: event.clientX, y: event.clientY };
  }

  // A sideways flick steps through the process; up and down is left to the page scroll.
  function onPointerUp(event: PointerEvent) {
    const start = swipe.current;
    swipe.current = null;
    if (!start || !navigator.current) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    swiped.current = true;
    navigator.current.go(navigator.current.selected() + (dx < 0 ? 1 : -1));
  }

  function onClick(event: { clientX: number; clientY: number }) {
    if (swiped.current) return;
    const cell = navigator.current?.cellAt(event.clientX, event.clientY) ?? -1;
    if (cell !== -1) navigator.current?.press(cell);
  }

  function onStepKeyDown(event: KeyboardEvent, index: number) {
    const next =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? index + 1
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? count - 1
              : -1;
    if (next < 0 || next >= count) return;
    event.preventDefault();
    buttons.current[next]?.focus({ preventScroll: true });
  }

  return (
    <div
      ref={wrap}
      className="noid-nav"
      data-mobile={device.isMobile}
      style={{
        height: `calc(${distance}px + var(--noid-view-height))`,
        "--noid-border-opacity": info.borderOpacity,
        "--noid-active-border-opacity": info.activeBorderOpacity,
        "--noid-border-width": info.borderWidth,
        "--noid-panel-width": `${info.panelWidth}vw`,
        "--noid-panel-opacity": info.panelOpacity,
        "--noid-panel-fade-start": `${info.panelFadeStart}%`,
        "--noid-panel-fade-end": `${info.panelFadeEnd}%`,
        "--noid-panel-title-size": `${info.panelTitleSize}rem`,
        "--noid-panel-description-size": `${info.panelDescriptionSize}rem`,
        "--noid-panel-title-color": info.panelTitleColor,
        "--noid-panel-text-color": info.panelTextColor,
        "--noid-panel-fade": `${info.panelFadeMs}ms`,
        "--noid-mobile-panel-height": `${info.mobilePanelHeight}px`,
      }}
    >
      {scroll.snap && device.hasTouch && (
        <div className="noid-nav__snaps" aria-hidden="true">
          {steps.map((item, index) => (
            <div key={index} style={{ top: progressOf(layout, index) * distance }} />
          ))}
        </div>
      )}

      <div ref={viewport} className="noid-nav__viewport">
        <div
          ref={stack}
          className="noid-nav__stack"
          data-pointing={state.hovered !== -1}
          style={{ aspectRatio: `${STACK_WIDTH} / ${layout.height}` }}
          onPointerMove={onPointerMove}
          onPointerLeave={() => navigator.current?.pointer(null)}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipe.current = null)}
          onClick={onClick}
        >
          {/* One canvas and one SVG for the whole stack. The layer reaches past the stack so an opened cell is not clipped. */}
          <div
            className="noid-nav__layer"
            style={{ top: `${(-layout.pad / layout.height) * 100}%`, bottom: `${(-layout.pad / layout.height) * 100}%` }}
          >
            {flat ? (
              steps.map((item, index) => {
                const adjust = settings[`cell${index}`];
                return (
                  <div
                    key={index}
                    ref={(element) => {
                      if (element) flats.current[index] = element;
                    }}
                    className="noid-nav__flat"
                    data-active={index === active}
                    style={{ height: `${(layout.sceneHeight / stackHeight) * 100}%` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- clipped and transformed by hand, like the glass it stands in for */}
                    <img
                      src={item.cell.image}
                      alt=""
                      draggable={false}
                      loading="lazy"
                      style={{
                        transform: `translate(${adjust.offsetX * 100}%, ${adjust.offsetY * 100}%) rotate(${adjust.rotation}deg) scale(${adjust.scale})`,
                        filter: `brightness(${adjust.brightness}) contrast(${adjust.contrast}) saturate(${adjust.saturation})`,
                      }}
                    />
                  </div>
                );
              })
            ) : (
              <div ref={glass} className="noid-nav__glass" aria-hidden="true" />
            )}
            <svg
              className="noid-nav__outlines"
              viewBox={`0 0 ${STACK_WIDTH} ${stackHeight}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={info.borderColor} stopOpacity="0.95" />
                  <stop offset="25%" stopColor={info.borderColor} stopOpacity="0.30" />
                  <stop offset="50%" stopColor={info.borderColor} stopOpacity="0.80" />
                  <stop offset="75%" stopColor={info.borderColor} stopOpacity="0.20" />
                  <stop offset="100%" stopColor={info.borderColor} stopOpacity="0.95" />
                </linearGradient>
              </defs>
              {/* The active outline is drawn last so it sits over its neighbours'. The frame loop writes each path's `d`. */}
              {steps
                .map((item, index) => index)
                .sort((a, b) => Number(a === active) - Number(b === active))
                .map((index) => (
                  <path
                    key={index}
                    ref={(element) => {
                      if (element) outlines.current[index] = element;
                    }}
                    data-active={index === active}
                    data-focused={index === focused}
                    fill="none"
                    stroke={`url(#${gradientId})`}
                  />
                ))}
            </svg>
          </div>
        </div>

        {/* How the keyboard and screen readers reach the cells: one tab stop, arrows to move, Enter to open. */}
        <ol className="noid-nav__steps" aria-label="Design process">
          {steps.map((item, index) => (
            <li key={index}>
              <button
                ref={(element) => {
                  if (element) buttons.current[index] = element;
                }}
                type="button"
                tabIndex={index === state.selected ? 0 : -1}
                aria-current={index === state.selected ? "step" : undefined}
                onFocus={(event) => {
                  if (!event.currentTarget.matches(":focus-visible")) return;
                  setFocused(index);
                  navigator.current?.go(index);
                }}
                onBlur={() => setFocused(-1)}
                onKeyDown={(event) => onStepKeyDown(event, index)}
                onClick={() => navigator.current?.press(index)}
              >
                {`Step ${index + 1} of ${count}: ${item.title}. Open its gallery.`}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {step && (
        <div className="noid-nav__info" data-shown={state.panel && expanded === -1} aria-live="polite">
          <div className="noid-nav__info-field" />
          <div key={state.selected} className="noid-nav__info-content">
            <h3 className="noid-nav__info-title">{step.title}</h3>
            <p className="noid-nav__info-description">{step.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}

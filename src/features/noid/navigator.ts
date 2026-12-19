import { fitCanvas } from "@/lib/render/canvas";
import { getDevice, subscribeDevice } from "@/lib/render/device";
import { type Tick, ticker } from "@/lib/render/ticker";
import { rgb } from "@/lib/toolbox/schema";
import { createGlassStack, type GlassCell, type GlassParams, type GlassStack } from "./glass-stack";
import { computeLayout, type Layout, outline, progressOf, Spring, STACK_WIDTH, staircase } from "./layout";
import { noidSettings } from "./settings";

/**
 * The process navigator's frame loop: turns the scroll position into a focused
 * step, eases the cells toward it, and writes the result to the canvas (or the
 * flat cells), the outlines and the stack's position. Plain TypeScript; the
 * React component around it only renders the elements and relays input.
 */

/** What the React side shows. A new object is handed over only when a field changes. */
export type NavigatorState = {
  /** The step nearest the focus. */
  selected: number;
  /** The cell under the mouse, or -1. */
  hovered: number;
  /** Whether the step's title and description are on screen. */
  panel: boolean;
};

export const INITIAL_STATE: NavigatorState = { selected: 0, hovered: -1, panel: false };

export type NavigatorElements = {
  /** The page's scrolling element. */
  scroller: HTMLElement;
  /** The tall track whose scroll distance moves through the steps. */
  wrap: HTMLElement;
  /** The screen-sized box that stays put while the track scrolls. */
  viewport: HTMLElement;
  /** The cells' container, slid up and down to keep the focused cell in place. */
  stack: HTMLElement;
  /** One border per step, by step index. */
  outlines: readonly SVGPathElement[];
  /** Where the glass canvas goes, or null to use `flats`. */
  glass: HTMLElement | null;
  /** One image box per step for when there is no glass, by step index. */
  flats: readonly HTMLElement[];
};

export type NavigatorCallbacks = {
  onState(state: NavigatorState): void;
  /** The visitor chose a step and the stack has arrived on it. */
  onOpen(step: number): void;
  /** WebGL is unavailable or its context was lost: switch to the flat cells. */
  onGlassLost(): void;
};

export type Navigator = {
  /** The mouse is at this point (client coordinates), or has left (`null`). */
  pointer(point: { x: number; y: number } | null): void;
  /** The step drawn at this point, or -1. */
  cellAt(x: number, y: number): number;
  /** Open `step`, travelling to it first if it is not the focused one. */
  press(step: number): void;
  /** Travel to `step` without opening it. */
  go(step: number): void;
  selected(): number;
  /** The step whose gallery is open (its cell grows), or -1. */
  setExpanded(step: number): void;
  dispose(): void;
};

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
/** A chosen step is given up on once scrolling has stopped short of it for this long. */
const PENDING_TIMEOUT_MS = 400;

// The original capped the canvas on mid-range machines, where the full budget dropped frames.
function isModerateHardware() {
  const memory = "deviceMemory" in navigator && typeof navigator.deviceMemory === "number" ? navigator.deviceMemory : 0;
  return (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 8) || (memory > 0 && memory <= 8);
}

let instances = 0;

export function createNavigator(
  elements: NavigatorElements,
  images: readonly string[],
  callbacks: NavigatorCallbacks,
): Navigator {
  const count = images.length;
  const tickerId = `noid-navigator-${++instances}`;
  const focus = new Spring(0);
  const hover = images.map(() => new Spring(0));

  let values = noidSettings.get();
  let layout: Layout = computeLayout({ ...values.geometry, decay: values.scroll.decay }, count);
  let params: GlassParams = { ...values.refraction, ...values.lighting };
  let tint = rgb(values.tint.color);

  let state = INITIAL_STATE;
  let selected = 0;
  let hovered = -1;
  let pending = -1;
  let panel = false;
  let pointer: { x: number; y: number } | null = null;

  let running = false;
  let requested = false;
  let disposed = false;
  let measureDue = true;
  let measured = false;
  let near = false;
  let lastScroll = 0;
  /** Bumped whenever something other than the cell geometry calls for a redraw. */
  let version = 0;

  // Measured from the DOM on scroll and resize; everything per-frame works from these.
  let parallaxY = 0;
  let focusY = 0;
  let anchorOffset = 0;
  let viewportTop = 0;
  let writtenParallaxY = Number.NaN;
  let stackLeft = 0;
  let stackTop = 0;
  let stackWidth = 1;

  // The cells as last laid out, in virtual units from the top of the stack.
  const tops = new Float64Array(count);
  const heights = new Float64Array(count);
  const activity = new Float64Array(count);
  const openness = new Float64Array(count).fill(1);
  let opening: { cell: number; from: number; to: number; start: number; duration: number } | null = null;
  // What the last painted frame looked like, to skip frames that would look the same.
  let signature = new Float64Array(count * 3 + 3).fill(Number.NaN);
  let scratch = new Float64Array(count * 3 + 3);

  const cells: GlassCell[] = images.map((src) => ({
    src,
    vertices: new Float32Array(8),
    box: [0, 0, STACK_WIDTH, 0],
    center: [STACK_WIDTH / 2, 0],
    maxDepth: 0,
    tint: [1, 1, 1, 0],
    hovered: false,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    brightness: 1,
    contrast: 1,
    vibrance: 0,
    saturation: 1,
  }));
  const drawOrder: GlassCell[] = [];

  // The navigator makes its own canvas: disposing the glass gives up the WebGL
  // context for good, so a canvas must never outlive the navigator that drew on it.
  let canvas: HTMLCanvasElement | null = null;
  let glass: GlassStack | null = null;
  let renderScale = 1;
  let budget = 0;
  let stopFitting = () => {};

  function wake() {
    requested = true;
    if (running || disposed) return;
    running = true;
    ticker.add(tickerId, frame);
  }

  function redraw() {
    version++;
    wake();
  }

  function remeasure() {
    measureDue = true;
    redraw();
  }

  /** (Re)fit the canvas whenever the pixel budget it is held to changes. */
  function fit() {
    if (!canvas || !glass) return;
    const next = Math.min(
      getDevice().maxGlassPixels,
      values.rendering.pixelBudget,
      isModerateHardware() ? 1_500_000 : Infinity,
    );
    if (next === budget) return;
    budget = next;
    stopFitting();
    stopFitting = fitCanvas(
      canvas,
      (_width, _height, ratio) => {
        renderScale = Math.min(1, ratio / getDevice().maxPixelRatio);
        redraw();
      },
      { maxPixels: budget },
    );
  }

  function emit() {
    // The panel steps aside while the stack travels to a chosen step.
    const shown = panel && pending === -1;
    if (state.selected === selected && state.hovered === hovered && state.panel === shown) return;
    state = { selected, hovered, panel: shown };
    callbacks.onState(state);
  }

  /** Read the scroll position and the sizes it is judged against. The only place layout is read. */
  function measure() {
    measureDue = false;
    const { scroll, info } = values;
    const frameRect = elements.scroller.getBoundingClientRect();
    const wrapRect = elements.wrap.getBoundingClientRect();
    const viewportRect = elements.viewport.getBoundingClientRect();
    const viewHeight = elements.scroller.clientHeight;
    const wrapTop = wrapRect.top - frameRect.top;
    const wrapBottom = wrapRect.bottom - frameRect.top;
    // The stack's real width: the original assumed at most 1600 px, which left
    // the focused cell drifting down the screen on wider windows.
    stackWidth = Math.max(1, elements.stack.clientWidth);
    const scale = stackWidth / STACK_WIDTH;
    const stackHeight = layout.height * scale;
    const distance = layout.height * scroll.scrollMultiplier;

    const progress = Math.min(1, Math.max(0, -wrapTop / distance));
    const first = layout.targets[0] ?? 0;
    const last = layout.targets[count - 1] ?? first;
    const target = first + progress * (last - first);

    // Where the stack's top must be for `target` to sit on the focus line.
    const top = viewHeight * scroll.focusLine - target * scale;
    // The stack is centred in its viewport by CSS; this is the offset from there.
    focusY = viewHeight * scroll.focusLine;
    viewportTop = viewportRect.top;
    anchorOffset = focusY - viewHeight / 2 + stackHeight / 2;
    stackLeft = viewportRect.left;

    // The info panel is fixed to the screen, so it waits for the first cell to
    // show (its top is cut off above the track) and retires before the closing copy.
    const appearance = Math.max(0, -top) + info.panelAppearanceOffset;
    panel = wrapTop < viewHeight - appearance && wrapBottom > viewHeight + 120;

    // The targets are evenly spaced, so progress maps straight onto a fractional step.
    focus.target = staircase(progress * (count - 1));
    if (!measured) {
      measured = true;
      focus.snap(focus.target);
    }
  }

  /** Ease a cell's open scale (1 → `expand` and back) along a cubic. Returns true when done. */
  function stepOpening(now: number) {
    if (!opening) return true;
    const t = Math.min(Math.max((now - opening.start) / opening.duration, 0), 1);
    openness[opening.cell] = opening.from + (opening.to - opening.from) * (1 - (1 - t) ** 3);
    if (t < 1) return false;
    opening = null;
    return true;
  }

  function select() {
    if (pending !== -1) {
      if (Math.abs(focus.current - pending) < 0.08) {
        const step = pending;
        pending = -1;
        selected = step;
        callbacks.onOpen(step);
      }
      return;
    }
    const nearest = Math.round(focus.current);
    if (nearest >= 0 && nearest < count) selected = nearest;
  }

  /** Lay the cells out for the current spring values. */
  function arrange() {
    const { minHeight, maxHeight, decay } = layout;
    const position = Math.max(0, Math.min(count - 1, focus.current));
    const a = Math.floor(position);
    const b = Math.min(count - 1, a + 1);
    const t = position - a;
    let growth = 0;
    for (let i = 0; i < count; i++) {
      const light = (1 - t) * decay ** Math.abs(i - a) + t * decay ** Math.abs(i - b);
      const act = light + (1 - light) * hover[i].current * 0.36;
      const height = minHeight + act * (maxHeight - minHeight);
      activity[i] = act;
      heights[i] = height * openness[i];
      growth += heights[i] - height;
    }
    // An opening cell pushes its neighbours apart evenly: half the growth goes up, half down.
    let y = -growth / 2;
    for (let i = 0; i < count; i++) {
      tops[i] = y;
      y += heights[i];
    }
    // Track the actual artwork centres as neighbours expand and contract.
    const center = (i: number) => tops[i] + (heights[i] + layout.slant) / 2;
    const shift = ((1 - t) * center(a) + t * center(b)) * stackWidth / STACK_WIDTH;
    parallaxY = anchorOffset - shift;
    stackTop = viewportTop + focusY - shift;
  }

  function hit(x: number, y: number) {
    const k = STACK_WIDTH / stackWidth;
    const vx = (x - stackLeft) * k;
    const vy = (y - stackTop) * k;
    if (vx < 0 || vx > STACK_WIDTH) return -1;
    const shear = (layout.slant * vx) / STACK_WIDTH;
    for (let i = 0; i < count; i++) {
      if (vy >= tops[i] + shear && vy < tops[i] + shear + heights[i]) return i;
    }
    return -1;
  }

  function setHovered(next: number) {
    if (next === hovered) return;
    hovered = next;
    hover.forEach((spring, i) => { spring.target = i === next ? 1 : 0; });
    redraw();
  }

  /** Write the frame: stack position, outlines, and the glass or flat cells. */
  function paint() {
    if (parallaxY !== writtenParallaxY) {
      writtenParallaxY = parallaxY;
      elements.stack.style.transform = `translate3d(0, ${parallaxY.toFixed(2)}px, 0)`;
    }

    // Skip the redraw when nothing moved by half a device pixel: the springs
    // spend many frames converging on values that look identical.
    const active = hovered !== -1 ? hovered : selected;
    const quantum = ((canvas?.width ?? stackWidth * getDevice().maxPixelRatio) / STACK_WIDTH) * 2;
    scratch[0] = version;
    scratch[1] = active;
    scratch[2] = selected;
    for (let i = 0; i < count; i++) {
      scratch[3 + i * 3] = Math.round(tops[i] * quantum);
      scratch[4 + i * 3] = Math.round(heights[i] * quantum);
      scratch[5 + i * 3] = Math.round(activity[i] * 255);
    }
    if (scratch.every((value, i) => value === signature[i])) return;
    [signature, scratch] = [scratch, signature];

    const { slant, sceneHeight, pad } = layout;
    const tintAlpha = values.info.tintStrength;
    for (let i = 0; i < count; i++) {
      const cell = cells[i];
      const height = heights[i];
      const top = tops[i] + pad;
      const adjust = values[`cell${i}`];
      cell.vertices.set([0, top, STACK_WIDTH, top + slant, STACK_WIDTH, top + height + slant, 0, top + height]);
      cell.box[1] = top;
      cell.box[3] = sceneHeight;
      cell.center[1] = top + (slant + height) / 2;
      cell.maxDepth = height / 2;
      cell.tint = [tint[0], tint[1], tint[2], Math.min(0.92, (1 - activity[i]) * tintAlpha)];
      cell.hovered = i === active;
      cell.scale = adjust.scale;
      cell.offsetX = adjust.offsetX;
      cell.offsetY = adjust.offsetY;
      cell.rotation = (adjust.rotation * Math.PI) / 180;
      cell.brightness = adjust.brightness;
      cell.contrast = adjust.contrast;
      cell.vibrance = adjust.vibrance;
      cell.saturation = adjust.saturation;
      elements.outlines[i]?.setAttribute("d", outline(cell.vertices));

      const flat = elements.flats[i];
      if (flat) {
        // The box is `sceneHeight` tall, so these percentages are of the box itself.
        const percent = (value: number) => `${((value / sceneHeight) * 100).toFixed(3)}%`;
        flat.style.transform = `translate3d(0, ${percent(top)}, 0)`;
        flat.style.clipPath = `polygon(0 0, 100% ${percent(slant)}, 100% ${percent(height + slant)}, 0 ${percent(height)})`;
        flat.style.opacity = (0.3 + activity[i] * 0.7).toFixed(3);
      }
    }

    if (!glass) return;
    // The active cell used to win on z-index; on one canvas that is draw order, so it goes last.
    drawOrder.length = 0;
    for (let i = 0; i < count; i++) if (i !== active) drawOrder.push(cells[i]);
    if (active >= 0 && active < count) drawOrder.push(cells[active]);
    const quality = values.refraction.quality === "auto" ? getDevice().quality : values.refraction.quality;
    glass.draw({ cells: drawOrder, params, quality, logicalWidth: STACK_WIDTH, renderScale });
  }

  function frame(tick: Tick) {
    requested = false;
    const next = noidSettings.get();
    if (next !== values) {
      values = next;
      layout = computeLayout({ ...values.geometry, decay: values.scroll.decay }, count);
      params = { ...values.refraction, ...values.lighting };
      tint = rgb(values.tint.color);
      measureDue = true;
      version++;
      fit();
    }
    if (measureDue) measure();

    const { scroll } = values;
    const focusAtRest = focus.step(tick.delta, scroll.springStiffness, scroll.springDamping, 0.001);
    let hoverAtRest = true;
    for (const spring of hover) {
      if (!spring.step(tick.delta, scroll.hoverStiffness, 1, 0.002)) hoverAtRest = false;
    }
    const openingDone = stepOpening(tick.timestamp);
    let atRest = focusAtRest && hoverAtRest && openingDone;

    select();
    // A chosen step that scrolling never reached (the visitor took over) is let go.
    if (pending !== -1 && atRest) {
      if (tick.timestamp - lastScroll > PENDING_TIMEOUT_MS) pending = -1;
      else atRest = false;
    }

    arrange();
    // The cells slide under a resting mouse as the page scrolls.
    if (pointer) setHovered(hit(pointer.x, pointer.y));
    if (near) paint();
    emit();

    running = !atRest || requested;
    return running;
  }

  function travel(step: number) {
    const { scroller, wrap } = elements;
    const distance = layout.height * values.scroll.scrollMultiplier;
    const wrapTop = wrap.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    lastScroll = performance.now();
    scroller.scrollTo({
      top: scroller.scrollTop + wrapTop + progressOf(layout, step) * distance,
      behavior: getDevice().reducedMotion ? "auto" : "smooth",
    });
  }

  function onScroll() {
    lastScroll = performance.now();
    measureDue = true;
    wake();
  }

  /** The visitor scrolling by hand cancels a journey to a chosen step. */
  function release(event: Event) {
    if (pending === -1) return;
    if (event instanceof KeyboardEvent && !SCROLL_KEYS.has(event.key)) return;
    pending = -1;
    wake();
  }

  function onContextLost(event: Event) {
    event.preventDefault();
    callbacks.onGlassLost();
  }

  const { scroller } = elements;
  scroller.addEventListener("scroll", onScroll, { passive: true });
  scroller.addEventListener("wheel", release, { passive: true });
  scroller.addEventListener("touchmove", release, { passive: true });
  scroller.addEventListener("keydown", release);

  const resizes = new ResizeObserver(remeasure);
  resizes.observe(scroller);
  resizes.observe(elements.stack);

  /**
   * Start the glass the first time it is needed. Waiting until then keeps a
   * WebGL context (and seven images) off visitors who never scroll this far.
   */
  function startGlass() {
    if (!elements.glass || canvas) return;
    canvas = document.createElement("canvas");
    glass = createGlassStack(canvas, redraw);
    if (!glass) return callbacks.onGlassLost();
    canvas.addEventListener("webglcontextlost", onContextLost);
    elements.glass.append(canvas);
    fit();
  }

  // Draw (and so load the cell images) only once the navigator is within half a screen of view.
  const nearness = new IntersectionObserver(
    (entries) => {
      near = entries.at(-1)?.isIntersecting ?? false;
      if (!near) return;
      startGlass();
      redraw();
    },
    { root: scroller, rootMargin: "50% 0px" },
  );
  nearness.observe(elements.wrap);

  const stopSettings = noidSettings.subscribe(wake);
  const stopDevice = subscribeDevice(() => {
    fit();
    redraw();
  });

  wake();

  return {
    pointer(point) {
      pointer = point;
      if (point) wake();
      else setHovered(-1);
    },
    cellAt: hit,
    press(step) {
      if (step < 0 || step >= count) return;
      if (step === selected && pending === -1) {
        callbacks.onOpen(step);
        return;
      }
      pending = step;
      travel(step);
      wake();
    },
    go(step) {
      if (step < 0 || step >= count) return;
      pending = -1;
      travel(step);
      wake();
    },
    selected: () => selected,
    setExpanded(step) {
      const { expand, expandMs, collapseMs } = values.geometry;
      const start = performance.now();
      if (step >= 0 && step < count) {
        opening = { cell: step, from: 1, to: expand, start, duration: expandMs };
      } else {
        const cell = openness.findIndex((scale) => Math.abs(scale - 1) > 0.02);
        if (cell === -1) return;
        opening = { cell, from: openness[cell], to: 1, start, duration: collapseMs };
      }
      wake();
    },
    dispose() {
      disposed = true;
      ticker.remove(tickerId);
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("wheel", release);
      scroller.removeEventListener("touchmove", release);
      scroller.removeEventListener("keydown", release);
      canvas?.removeEventListener("webglcontextlost", onContextLost);
      canvas?.remove();
      resizes.disconnect();
      nearness.disconnect();
      stopSettings();
      stopDevice();
      stopFitting();
      glass?.dispose();
    },
  };
}

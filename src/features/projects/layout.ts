/**
 * The carousel's geometry: which arrangement a screen gets, and where each
 * cover sits on the arc. Plain maths, ported from the original component.
 */

/** widescreen: arc on the left, title beside it. tablet and phone: arc along the top, title underneath. */
export type Mode = "widescreen" | "tablet" | "phone";

export type Size = { width: number; height: number };

/**
 * `width` × `height` is the part of the screen the page occupies. The carousel
 * is laid out in its own `layout` box, which is then drawn at `scale` about
 * the frame's centre.
 */
export type Frame = Size & { layout: Size; scale: number };

/** The smallest window the widescreen arrangement was designed for, and the smallest screen the arc ones were. */
const WIDESCREEN_MIN_WIDTH = 1200;
const ARC_MIN: Size = { width: 390, height: 700 };

/** The part of a layout section the geometry needs. */
export type Arc = {
  focusX: number;
  focusY: number;
  arcRadius: number;
  coverGap: number;
  spotlightGap: number;
  rotation: number;
};

export function modeFor({ width, height }: Size): Mode {
  // A phone on its side is wide but far too short for the arc-on-top layouts:
  // it gets the desktop arrangement, scaled down like a small desktop window.
  if (width >= WIDESCREEN_MIN_WIDTH || (width > height && height < 560)) return "widescreen";
  return width < 768 ? "phone" : "tablet";
}

/**
 * A screen smaller than the arrangement was designed for is laid out as if it
 * were that minimum size and then shrunk to fit, so covers never outgrow the
 * arc they sit on. At the sizes the original supported this changes nothing.
 */
export function frameFor({ width, height }: Size, mode: Mode): Frame {
  if (mode === "widescreen") {
    const grow = Math.max(1, WIDESCREEN_MIN_WIDTH / width);
    const virtual = { width: width * grow, height: height * grow };
    const widest = (size: Size) => Math.min(size.width, Math.round((size.height * 16) / 9));
    return {
      width: widest({ width, height }),
      height,
      layout: { width: widest(virtual), height: virtual.height },
      scale: Math.min(virtual.width / 1920, virtual.height / 945, 1) / grow,
    };
  }
  const grow = Math.max(1, ARC_MIN.width / width, ARC_MIN.height / height);
  return { width, height, layout: { width: width * grow, height: height * grow }, scale: 1 / grow };
}

/** Degrees round the arc for the cover `distance` steps from the spotlight (which sits at 0). */
export function angleFor(distance: number, arc: Arc) {
  if (distance === 0) return 0;
  return Math.sign(distance) * (arc.spotlightGap + (Math.abs(distance) - 1) * arc.coverGap);
}

/** Where a cover at `angle` sits in the frame, in pixels. */
export function positionFor(angle: number, frame: Size, arc: Arc, mode: Mode) {
  const activeX = frame.width * arc.focusX;
  const activeY = frame.height * arc.focusY;

  if (mode === "widescreen") {
    // The circle's centre is to the left of the spotlight; covers fan out above and below it.
    const radius = Math.max(1, frame.width * arc.arcRadius);
    const radians = (angle * Math.PI) / 180;
    return { x: activeX - radius + radius * Math.cos(radians), y: activeY - radius * Math.sin(radians) };
  }

  // The circle's centre is below the spotlight; covers fall away to either side.
  const radius = Math.max(1, frame.height * arc.arcRadius);
  const radians = ((angle + 90) * Math.PI) / 180;
  return { x: activeX + radius * Math.cos(radians), y: activeY + radius - radius * Math.sin(radians) };
}

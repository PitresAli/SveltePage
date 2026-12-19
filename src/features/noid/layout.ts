/**
 * The geometry of the process navigator, in its own "virtual" units: a stack
 * of slanted cells 1600 units wide, where the focused cell is tall and its
 * neighbours fall away by `decay` per step. Pure functions, shared by the
 * React component (which sizes the DOM from them) and the frame loop.
 */

/** Width of the stack in virtual units. Everything else scales from it. */
export const STACK_WIDTH = 1600;

export type Geometry = {
  slant: number;
  minHeight: number;
  maxHeight: number;
  decay: number;
  expand: number;
};

export type Layout = Geometry & {
  count: number;
  /** Where the stack is centred for each step, evenly spaced so every step costs the same scroll. */
  targets: number[];
  /** Height of the stack in its tallest configuration. */
  height: number;
  /** The box a cell's image is framed within: the slant plus a fully opened cell. */
  sceneHeight: number;
  /** Room above and below the stack for a cell that has opened up. */
  pad: number;
};

function heightWhenFocused(geometry: Geometry, cell: number, focus: number) {
  return geometry.minHeight + geometry.decay ** Math.abs(cell - focus) * (geometry.maxHeight - geometry.minHeight);
}

/** Top of `cell` when `focus` is the focused step. */
function topWhenFocused(geometry: Geometry, cell: number, focus: number) {
  let y = 0;
  for (let j = 0; j < cell; j++) y += heightWhenFocused(geometry, j, focus);
  return y;
}

export function computeLayout(geometry: Geometry, count: number): Layout {
  const steps = Array.from({ length: count }, (_, k) => k);
  // A focused cell is exactly maxHeight tall; aim at its middle, slant included.
  const raw = steps.map((k) => topWhenFocused(geometry, k, k) + (geometry.maxHeight + geometry.slant) / 2);
  const first = raw[0] ?? 0;
  const spacing = count > 1 ? (raw[count - 1] - first) / (count - 1) : 0;
  const tallest = Math.max(
    0,
    ...steps.map((k) => topWhenFocused(geometry, count - 1, k) + heightWhenFocused(geometry, count - 1, k)),
  );
  return {
    ...geometry,
    count,
    targets: steps.map((k) => first + k * spacing),
    height: tallest + geometry.slant,
    sceneHeight: geometry.maxHeight * geometry.expand + geometry.slant,
    pad: geometry.maxHeight * (geometry.expand - 1),
  };
}

/** How far through the steps (0..1) the stack is when centred on `step`. */
export function progressOf(layout: Layout, step: number) {
  const span = layout.targets[layout.count - 1] - layout.targets[0];
  return span > 0 ? (layout.targets[step] - layout.targets[0]) / span : 0;
}

/**
 * Hold on each step and hurry between them: a fractional step index bent so
 * it lingers near whole numbers.
 */
export function staircase(x: number) {
  return x - (0.32 * Math.sin(2 * Math.PI * x)) / (2 * Math.PI);
}

/**
 * A critically-tunable spring on one number, stepped by hand from the shared
 * ticker. The integration is Svelte's `Spring`, which the original navigator
 * was tuned against, so the same stiffness and damping feel the same.
 */
export class Spring {
  target: number;
  private last: number;

  constructor(public current = 0) {
    this.target = current;
    this.last = current;
  }

  /** Advance by `delta` ms. Returns true once it has come to rest on the target. */
  step(delta: number, stiffness: number, damping: number, precision: number) {
    // Long frames are clamped so a stall cannot fling the spring past its target.
    const dt = (Math.min(delta, 1000 / 30) * 60) / 1000;
    const offset = this.target - this.current;
    const velocity = (this.current - this.last) / (dt || 1 / 60);
    const change = damping === 1
      ? offset * (1 - (1 - stiffness) ** dt)
      : (velocity + stiffness * offset - damping * velocity) * dt;
    this.last = this.current;
    if (Math.abs(change) < precision && Math.abs(offset) < precision) {
      this.current = this.target;
      return true;
    }
    this.current += change;
    return false;
  }

  /** Jump to `value` with no motion left in it. */
  snap(value: number) {
    this.current = this.target = this.last = value;
  }
}

/** The SVG path through four corners given as flat x, y pairs. */
export function outline(vertices: ArrayLike<number>) {
  return `M ${vertices[0]},${vertices[1]} L ${vertices[2]},${vertices[3]} L ${vertices[4]},${vertices[5]} L ${vertices[6]},${vertices[7]} Z`;
}

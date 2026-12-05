import { type Tick, ticker } from "@/lib/render/ticker";

/** The original's per-frame constants assume a 60 Hz display; this converts them to real time. */
export const FRAME_MS = 1000 / 60;

const TICKER_ID = "projects-scroll";

/**
 * Which project is in the spotlight. Wheel, keys, swipes and clicks all move a
 * floating target; the position eases toward it and the spotlight is whichever
 * project it is nearest. The covers themselves move with CSS transitions when
 * the spotlight changes, so this only ticks while the position is catching up.
 */
export function createScroller(count: number, initial: number, smoothing: () => number) {
  const listeners = new Set<(spotlight: number) => void>();
  const last = Math.max(0, count - 1);
  let spotlight = Math.min(last, Math.max(0, initial));
  let offset = spotlight;
  let target = spotlight;

  function frame({ delta }: Tick) {
    const remaining = target - offset;
    const arrived = Math.abs(remaining) < 0.001;
    offset = arrived ? target : offset + remaining * (1 - (1 - smoothing()) ** (delta / FRAME_MS));

    const nearest = Math.min(last, Math.max(0, Math.round(offset)));
    if (nearest !== spotlight) {
      spotlight = nearest;
      for (const listener of listeners) listener(spotlight);
    }
    return !arrived;
  }

  function aim(next: number) {
    target = Math.min(last, Math.max(0, next));
    if (!ticker.has(TICKER_ID)) ticker.add(TICKER_ID, frame);
  }

  return {
    get spotlight() {
      return spotlight;
    },
    /** Nudge by a fraction of a project, as a wheel or trackpad does. */
    nudge: (by: number) => aim(target + by),
    /** Move a whole number of projects from the one in the spotlight. */
    step: (by: number) => aim(spotlight + by),
    goTo: aim,
    /** Be told when a different project takes the spotlight. Returns the unsubscribe. */
    subscribe(listener: (spotlight: number) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    stop: () => ticker.remove(TICKER_ID),
  };
}

export type Scroller = ReturnType<typeof createScroller>;

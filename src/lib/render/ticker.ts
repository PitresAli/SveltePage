import { renderSettings } from "@/lib/toolbox/shared";
import { getDevice } from "./device";

/**
 * The one animation loop for the whole site. Every scene and animated bit of
 * UI subscribes here instead of calling requestAnimationFrame itself, so there
 * is a single frame budget, one place that honours the frame-rate cap and
 * "ambient motion" switch from the toolbox, and nothing runs when nobody is
 * subscribed or the tab is hidden.
 */
export type Tick = {
  /** requestAnimationFrame's timestamp, in ms. */
  timestamp: number;
  /** Real ms since the last tick, clamped to 100. Use it to ease interaction. */
  delta: number;
  /** The ambient clock, in ms. It stops while `still`, so drifting things hold their pose. */
  elapsed: number;
  /** Ambient motion is off (reduced-motion preference or the toolbox switch). */
  still: boolean;
};

type Subscriber = { callback: (tick: Tick) => boolean | void; priority: number };

const subscribers = new Map<string, Subscriber>();
const statListeners = new Set<() => void>();
let ordered: Subscriber[] = [];
let frame = 0;
let last = 0;
let elapsed = 0;
let fps = 0;
let lastReport = 0;

function sort() {
  ordered = [...subscribers.values()].sort((a, b) => a.priority - b.priority);
}

function run(now: number) {
  frame = 0;
  if (document.hidden || subscribers.size === 0) return;
  frame = requestAnimationFrame(run);

  const cap = renderSettings.get().render.frameRate;
  // The tolerance keeps a frame that lands a hair early from being skipped.
  if (last && cap !== "display" && now - last < 1000 / Number(cap) - 4) return;

  const raw = last ? now - last : 16.7;
  const delta = Math.min(Math.max(raw, 0), 100);
  last = now;
  const still = getDevice().reducedMotion || !renderSettings.get().render.motion;
  if (!still) elapsed += delta;

  if (raw > 0) fps += (1000 / raw - fps) * 0.1;
  if (now - lastReport > 500) {
    lastReport = now;
    for (const listener of statListeners) listener();
  }

  const tick: Tick = { timestamp: now, delta, elapsed, still };
  for (const subscriber of ordered) {
    try {
      // A callback that returns false has finished and is dropped.
      if (subscriber.callback(tick) === false) {
        for (const [id, entry] of subscribers) if (entry === subscriber) ticker.remove(id);
      }
    } catch (error) {
      console.error("[ticker]", error);
    }
  }
}

function start() {
  if (frame || typeof window === "undefined" || document.hidden || subscribers.size === 0) return;
  last = 0; // waking from rest: do not count the time spent asleep as one long frame
  frame = requestAnimationFrame(run);
}

export const ticker = {
  /**
   * Call `callback` every frame until the returned function is called (or the
   * callback returns false). Lower `priority` runs first. Adding an id that is
   * already subscribed replaces it.
   */
  add(id: string, callback: Subscriber["callback"], priority = 0) {
    subscribers.set(id, { callback, priority });
    sort();
    start();
    const subscription = subscribers.get(id);
    return () => {
      if (subscribers.get(id) === subscription) ticker.remove(id);
    };
  },
  remove(id: string) {
    if (subscribers.delete(id)) sort();
  },
  has: (id: string) => subscribers.has(id),
  /** Smoothed frames per second, for the toolbox readout. */
  fps: () => Math.round(fps),
  /** Be told about twice a second while the loop runs. */
  subscribeStats(listener: () => void) {
    statListeners.add(listener);
    return () => statListeners.delete(listener);
  },
};

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else start();
  });
}

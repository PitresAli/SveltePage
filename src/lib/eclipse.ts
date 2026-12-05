import { useSyncExternalStore } from "react";

/**
 * Which eclipse the site is wearing. The home page shows it, the back button
 * and corner highlights take their colour from it, and returning home picks a
 * different one.
 */
const ECLIPSES = [
  {
    src: "/images/NewFrontPage/Ellipse_cropped_web.webp",
    filter: "none",
    opacity: 1,
    maskStop: "90%",
    glowColor: "rgba(255, 255, 255, 0.4)",
    glowSize: 250,
  },
  {
    src: "/images/eclipses/Test_cropped_web.webp",
    filter: "saturate(0)",
    opacity: 0.8,
    maskStop: "50%",
    glowColor: "rgba(255, 255, 255, 0.4)",
    glowSize: 250,
  },
  {
    src: "/images/eclipses/Test2_cropped_web.webp",
    filter: "hue-rotate(-10deg) saturate(2)",
    opacity: 1,
    maskStop: "85%",
    glowColor: "rgba(255, 105, 180, 0.25)",
    glowSize: 150,
  },
  {
    src: "/images/eclipses/Test3_cropped_web.webp",
    filter: "hue-rotate(210deg) saturate(1.5)",
    opacity: 1,
    maskStop: "50%",
    glowColor: "rgba(0, 119, 255, 0.5)",
    glowSize: 250,
  },
] as const;

export type EclipseTheme = (typeof ECLIPSES)[number];

const listeners = new Set<() => void>();
let index = 0;

export const eclipse = {
  count: ECLIPSES.length,
  current: (): EclipseTheme => ECLIPSES[index],
  /** Show eclipse `next` (wraps around). */
  select(next: number) {
    index = ((next % ECLIPSES.length) + ECLIPSES.length) % ECLIPSES.length;
    for (const listener of listeners) listener();
  },
  /** Switch to any eclipse other than the current one. */
  randomize() {
    eclipse.select(index + 1 + Math.floor(Math.random() * (ECLIPSES.length - 1)));
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

const first = (): EclipseTheme => ECLIPSES[0];

export const useEclipse = () => useSyncExternalStore(eclipse.subscribe, eclipse.current, first);

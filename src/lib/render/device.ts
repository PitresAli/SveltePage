import { useSyncExternalStore } from "react";
import { renderSettings } from "@/lib/toolbox/shared";

export type Quality = "low" | "medium" | "high";

/**
 * What this device can afford. Every scene sizes its canvas and picks its
 * shader path from here, so the whole site scales the same way and the
 * toolbox's Render tab can override it in one place.
 */
export type Device = {
  /** A phone-sized screen or a mobile browser. */
  isMobile: boolean;
  /** Few cores or little memory. */
  isLowEnd: boolean;
  hasTouch: boolean;
  reducedMotion: boolean;
  quality: Quality;
  /** Upper bound for canvas backing-store scale. */
  maxPixelRatio: number;
  /** Upper bound on pixels for one glass surface. */
  maxGlassPixels: number;
  screen: "small-mobile" | "mobile" | "tablet" | "desktop";
};

/** What the server renders and what the first client render must match. */
const SERVER: Device = {
  isMobile: false,
  isLowEnd: false,
  hasTouch: false,
  reducedMotion: false,
  quality: "high",
  maxPixelRatio: 2,
  maxGlassPixels: 2_000_000,
  screen: "desktop",
};

const MOBILE_AGENT = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
const listeners = new Set<() => void>();
let current: Device | null = null;

function measure(): Device {
  const { quality, pixelRatio } = renderSettings.get().render;
  const width = window.innerWidth;
  const isMobile = width < 768 || MOBILE_AGENT.test(navigator.userAgent);
  const memory = "deviceMemory" in navigator && typeof navigator.deviceMemory === "number" ? navigator.deviceMemory : 8;
  const isLowEnd = navigator.hardwareConcurrency <= 4 || memory <= 4;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const automatic: Quality = reducedMotion || isLowEnd || isMobile ? "low" : "high";
  const resolved = quality === "auto" ? automatic : quality;
  return {
    isMobile,
    isLowEnd,
    hasTouch: "ontouchstart" in window || navigator.maxTouchPoints > 0,
    reducedMotion,
    quality: resolved,
    // A low-end device stays at 1 unless the visitor asks for more in the toolbox.
    maxPixelRatio: Math.min(window.devicePixelRatio || 1, quality === "auto" ? Math.min(pixelRatio, isLowEnd ? 1 : isMobile ? 1.5 : 2) : pixelRatio),
    maxGlassPixels: resolved === "low" ? (isLowEnd ? 750_000 : 1_000_000) : 2_000_000,
    screen: width < 480 ? "small-mobile" : width < 768 ? "mobile" : width < 1024 ? "tablet" : "desktop",
  };
}

function refresh() {
  current = measure();
  for (const listener of listeners) listener();
}

function watch() {
  window.addEventListener("resize", refresh, { passive: true });
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", refresh);
  renderSettings.subscribe(refresh);
}

/** The current device profile. Cheap to call every frame; safe on the server. */
export function getDevice(): Device {
  if (typeof window === "undefined") return SERVER;
  if (!current) {
    current = measure();
    watch();
  }
  return current;
}

/** Be told when the profile changes (resize, motion preference, Render tab). */
export function subscribeDevice(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useDevice = () => useSyncExternalStore(subscribeDevice, getDevice, () => SERVER);

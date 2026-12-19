"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ticker } from "@/lib/render/ticker";
import { useSettings } from "@/lib/toolbox/settings";
import { renderSettings } from "@/lib/toolbox/shared";

/**
 * The small site-wide behaviours that live in the root layout: the
 * scroll-progress hairline and the optional frame-rate readout.
 */
export function SiteEffects() {
  const { stats } = useSettings(renderSettings).render;
  const fps = useSyncExternalStore(ticker.subscribeStats, ticker.fps, () => 0);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const range = document.documentElement.scrollHeight - window.innerHeight;
      const progress = range > 0 ? window.scrollY / range : 0;
      document.documentElement.style.setProperty("--scroll-progress", progress.toFixed(4));
    }
    function onScroll() {
      frame ||= requestAnimationFrame(update);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <div className="scroll-progress" aria-hidden="true">
        <div />
      </div>
      {stats && <div className="frame-stats">{fps} fps</div>}
    </>
  );
}

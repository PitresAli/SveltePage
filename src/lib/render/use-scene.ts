"use client";

import { type RefObject, useEffect, useId, useState } from "react";
import { fitCanvas, watchVisibility } from "./canvas";
import { getDevice } from "./device";
import { type Tick, ticker } from "./ticker";

/** A drawing that lives on one canvas. Framework-free, so the GL code stays plain TypeScript. */
export type Scene = {
  /** Draw one frame. Called only while the canvas is on screen. */
  frame(tick: Tick): void;
  /** The backing store changed to `width` × `height` device pixels. */
  resize(width: number, height: number, pixelRatio: number): void;
  dispose(): void;
};

export type SceneStatus = "pending" | "running" | "failed";

/**
 * Run a scene on a canvas for as long as the component is mounted. Handles
 * the parts every scene needs the same way: sizing to the device's pixel
 * budget, drawing only while visible, the shared ticker, a lost WebGL context
 * and cleanup.
 *
 * `create` builds the scene (it may be async, to load textures first) and must
 * be a stable function: define it at module level or wrap it in useCallback.
 * It can throw or reject when WebGL is unavailable. `signal` aborts if the
 * component unmounts while it loads.
 *
 * Returns "failed" when there is no scene to show, so the component can
 * render its still instead.
 */
export function useScene(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  create: (canvas: HTMLCanvasElement, signal: AbortSignal) => Scene | Promise<Scene>,
  { maxPixels, priority = 0 }: { maxPixels?: number; priority?: number } = {},
): SceneStatus {
  const id = useId();
  const [status, setStatus] = useState<SceneStatus>("pending");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const abort = new AbortController();
    let cleanup = () => {};

    function fail() {
      abort.abort();
      cleanup();
      setStatus("failed");
    }

    setStatus("pending");
    // Deferred a tick, so a mount that React abandons straight away (development's
    // double-run) never creates a scene at all.
    Promise.resolve()
      .then(() => (abort.signal.aborted ? null : create(canvas, abort.signal)))
      .then((scene) => {
        if (!scene) return;
        if (abort.signal.aborted) return scene.dispose();
        let first = true;
        let slowFrames = 0;
        let scale = 1;
        let stopFitting = () => {};
        cleanup = () => {
          cleanup = () => {};
          scene.dispose();
        };
        const draw = (tick: Tick) => {
          if (abort.signal.aborted || document.body.hasAttribute("data-lightbox")) return;
          try {
            scene.frame(tick);
            if (first) {
              first = false;
              setStatus("running");
            }
            // Shed pixels after sustained slow frames. Keep clocks and input at full speed.
            const low = getDevice().quality === "low";
            if (!low && scale < 1) {
              scale = 1;
              slowFrames = 0;
              stopFitting();
              stopFitting = fitCanvas(canvas, scene.resize, { maxPixels });
            } else if (low && scale > 0.6) {
              slowFrames = tick.delta > 45 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
              if (slowFrames >= 15) {
                slowFrames = 0;
                scale *= 0.75;
                stopFitting();
                stopFitting = fitCanvas(canvas, scene.resize, { maxPixels, scale });
              }
            }
          } catch (error) {
            console.error("Scene stopped", error);
            fail();
          }
        };
        stopFitting = fitCanvas(canvas, scene.resize, { maxPixels });
        const stopWatching = watchVisibility(canvas, (visible) => {
          if (visible) ticker.add(id, draw, priority);
          else ticker.remove(id);
        });
        canvas.addEventListener("webglcontextlost", fail);
        cleanup = () => {
          cleanup = () => {};
          stopFitting();
          stopWatching();
          ticker.remove(id);
          canvas.removeEventListener("webglcontextlost", fail);
          scene.dispose();
        };
      })
      .catch(() => {
        // Usually just "no WebGL here". The component shows its still; nothing to report.
        if (!abort.signal.aborted) fail();
      });

    return () => {
      abort.abort();
      cleanup();
    };
  }, [canvasRef, create, id, maxPixels, priority]);

  return status;
}

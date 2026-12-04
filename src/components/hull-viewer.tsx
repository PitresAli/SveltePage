"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, useState } from "react";
import type { HullScene, HullView } from "@/lib/hull-scene";

const VIEWS: readonly HullView[] = ["iso", "top", "front", "side", "back"];

type HullViewerProps = {
  model: string;
  /** Shown while the model loads, and kept if WebGL is unavailable. */
  poster: StaticImageData;
  label: string;
  className?: string;
};

/**
 * Interactive view of the ARGO hull: drag (or arrow keys) to orbit, presets to
 * snap to an elevation, and a mesh toggle. three.js is loaded on demand so it
 * never weighs on pages that don't show the hull.
 */
export function HullViewer({ model, poster, label, className }: HullViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<HullScene | null>(null);
  const [ready, setReady] = useState(false);
  // No preset is selected at first: the hull starts on its slow turntable.
  const [view, setView] = useState<HullView | null>(null);
  const [wireframe, setWireframe] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Aborting stops setup wherever it has got to: before the import resolves (React
    // strict mode mounts twice in development) or while the model is still downloading.
    const setup = new AbortController();
    function teardown() {
      sceneRef.current?.dispose();
      sceneRef.current = null;
      setReady(false);
    }
    import("@/lib/hull-scene")
      .then(({ createHullScene }) => createHullScene(canvas, model, { signal: setup.signal, onContextLost: teardown }))
      .then((scene) => {
        if (setup.signal.aborted) return scene.dispose();
        sceneRef.current = scene;
        setReady(true);
      })
      // Aborted, no WebGL, or the model failed to load: the poster stays.
      .catch(() => {});
    return () => {
      setup.abort();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [model]);

  return (
    <div className={`relative ${className ?? ""}`}>
      <Image
        src={poster}
        alt={ready ? "" : label}
        fill
        preload
        sizes="(min-width: 1024px) 920px, 100vw"
        className={`object-contain transition-opacity duration-500 ${ready ? "opacity-0" : "opacity-100"}`}
      />
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${label}. Drag or use the arrow keys to rotate.`}
        aria-hidden={!ready}
        tabIndex={ready ? 0 : -1}
        onPointerDown={() => setView(null)}
        onKeyDown={(event) => event.key.startsWith("Arrow") && setView(null)}
        className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y transition-opacity duration-500 active:cursor-grabbing ${ready ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      {ready && (
        <div className="small absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 pb-5">
          <div role="group" aria-label="View" className="flex rounded-full border border-line bg-surface/60 p-1 backdrop-blur-sm">
            {VIEWS.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={view === name}
                onClick={() => {
                  setView(name);
                  sceneRef.current?.setView(name);
                }}
                className="rounded-full px-3 py-1.5 text-mute transition-colors hover:text-ink aria-pressed:bg-ink aria-pressed:text-surface sm:px-4"
              >
                {name}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={wireframe}
            onClick={() => {
              setWireframe(!wireframe);
              sceneRef.current?.setWireframe(!wireframe);
            }}
            className="rounded-full border border-line bg-surface/60 px-4 py-2.5 text-mute backdrop-blur-sm transition-colors hover:text-ink aria-pressed:border-accent aria-pressed:text-accent"
          >
            mesh
          </button>
        </div>
      )}
    </div>
  );
}

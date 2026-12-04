"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { JourneyState } from "@/lib/journey";
import { site } from "@/content/site";
import { StarMark } from "./star-mark";

/** The layers in page order, with the theme the fixed chrome takes while each is on screen. */
const LAYERS = [
  { id: "orbit", label: "orbit", theme: "site" },
  { id: "about", label: "sky", theme: "sky" },
  { id: "work", label: "studio", theme: "noid" },
  { id: "argo", label: "abyss", theme: "argo" },
] as const;

/** Share of the abyss section spent sinking; the rest is the floor. Matches `FLOOR` in lib/journey/abyss.ts. */
const FLOOR = 0.86;
/** Confirmed depth of the Hranice Abyss, in metres. */
const ABYSS_DEPTH = 473.5;

const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;
const metres = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

/** The altimeter reading for a point in the descent. */
function readout({ station, t }: Pick<JourneyState, "station" | "t">) {
  if (station === 0) return { altitude: `${metres.format(408 * (90 / 408) ** t)} km`, note: "above the Earth" };
  if (station === 1) return { altitude: `${metres.format(Math.round(lerp(12000, 400, t) / 10) * 10)} m`, note: "and falling" };
  if (station === 2) return { altitude: "237 m", note: "Brno, ground level" };
  const depth = Math.min(t / FLOOR, 1) * ABYSS_DEPTH;
  return { altitude: `${metres.format(depth)} m`, note: `below the surface, ${(1 + depth / 10.06).toFixed(1)} atm` };
}

/**
 * The home page's frame: a fixed WebGL canvas behind the page, the header, and
 * an altimeter that doubles as navigation. The sections passed as children
 * (each marked `data-layer`) set how long every layer of the descent lasts.
 *
 * Until WebGL is running the sections keep their own solid backgrounds. If it
 * never starts (`data-state="failed"`), anything marked `.still` is shown in
 * its place, so the page reads fine without it.
 *
 * The header, gauge and rail take the theme of the layer on screen. Whenever
 * what is behind them is not that layer's own scene (a handover veil, or no
 * WebGL at all) they are `data-backed` and sit on that theme's surface colour.
 */
export function Journey({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chromeRef = useRef<HTMLDivElement>(null);
  const altitudeRef = useRef<HTMLSpanElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);
  const [state, setState] = useState<"pending" | "running" | "failed">("pending");
  const running = state === "running";

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const sections = [...root.querySelectorAll<HTMLElement>("[data-layer]")];
    const setup = new AbortController();
    let dispose = () => {};

    function onFrame(state: JourneyState) {
      const chrome = chromeRef.current;
      if (!chrome || !altitudeRef.current || !noteRef.current || !markerRef.current) return;
      const { altitude, note } = readout(state);
      altitudeRef.current.textContent = altitude;
      noteRef.current.textContent = note;
      chrome.dataset.theme = LAYERS[state.station].theme;
      // While one layer hands over to the next, the chrome sits on its own surface.
      chrome.dataset.backed = String(state.veiled);
      // The rail has five stops: the four layers and the floor at the bottom of the abyss.
      const along = state.station < 3 ? state.station + state.t : 3 + Math.min(state.t / FLOOR, 1);
      markerRef.current.style.top = `${(along / LAYERS.length) * 100}%`;
    }

    import("@/lib/journey")
      .then(({ createJourney }) => {
        if (setup.signal.aborted) return;
        const journey = createJourney(canvas, {
          sections,
          onFrame,
          onContextLost() {
            journey.dispose();
            setState("failed");
          },
        });
        dispose = journey.dispose;
        setState("running");
      })
      // No WebGL: the sections keep their solid backgrounds and show their stills.
      .catch(() => setState("failed"));

    return () => {
      setup.abort();
      dispose();
    };
  }, []);

  return (
    <div ref={rootRef} data-state={state} className="journey">
      <canvas ref={canvasRef} aria-hidden="true" className="fixed inset-0 -z-10 h-lvh w-full" />

      <div ref={chromeRef} data-theme="site" data-backed={!running} className="chrome pointer-events-none fixed inset-0 z-40 text-ink">
        <header className="chrome-surface pointer-events-auto">
          <div className="wrap flex h-14 items-center justify-between gap-6">
          <Link href="/" className="flex items-center gap-3" aria-label={`${site.name}, home`}>
            <StarMark className="h-5 w-auto" />
            <span className="display text-[0.8rem] max-sm:hidden">{site.name}</span>
          </Link>
          <nav aria-label="Main">
            <ul className="flex items-center gap-5 sm:gap-8">
              {site.nav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="small opacity-70 transition-opacity hover:opacity-100">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          </div>
        </header>

        {running && (
          <>
            <p
              className="chrome-surface absolute bottom-4 right-[clamp(1.25rem,4vw,3.5rem)] flex flex-col items-end rounded-lg px-3 py-2 text-right max-md:bg-surface/55 max-md:backdrop-blur-md"
              aria-hidden="true"
            >
              <span ref={altitudeRef} className="display num text-[clamp(1rem,2vw,1.6rem)]" />
              <span ref={noteRef} className="small mt-1 opacity-70" />
            </p>

            <nav
              aria-label="Layers"
              className="chrome-surface pointer-events-auto absolute right-[clamp(0.5rem,calc(4vw-0.75rem),2.75rem)] top-1/2 hidden h-[46svh] -translate-y-1/2 rounded-lg border-y-[1rem] border-transparent px-3 md:block"
            >
              <span className="absolute inset-y-0 right-[3px] w-px bg-current opacity-25" />
              <span ref={markerRef} className="absolute right-0 size-[7px] -translate-y-1/2 rounded-full bg-accent" />
              <ul className="relative h-full">
                {[...LAYERS, { id: "contact", label: "floor" }].map((layer, index) => (
                  <li key={layer.id} className="absolute right-0 -translate-y-1/2" style={{ top: `${(index / LAYERS.length) * 100}%` }}>
                    <a href={`#${layer.id}`} className="small flex items-center gap-3 opacity-60 transition-opacity hover:opacity-100">
                      {layer.label}
                      <span className="h-px w-[7px] bg-current" />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </>
        )}
      </div>

      {children}
    </div>
  );
}

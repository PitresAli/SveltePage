"use client";

import { useCallback, useRef, useState } from "react";
import { Lightbox } from "@/components/lightbox";
import { useSettings } from "@/lib/toolbox/settings";
import { argoPhoto, buildLog } from "./content";
import { argoSettings } from "./settings";
import { createLensScene, type LensScene } from "../pictures/lens-scene";
import { useScene } from "@/lib/render/use-scene";
import { lensDistance } from "@/lib/render/voronoi";

const entries = [...buildLog.entries].sort((a,b) => Number(b.date) - Number(a.date));
const illustrated = entries.filter(entry => entry.image);
const sources = illustrated.map(entry => entry.image);
const ordinals = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
  "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth"];
function caption(n: number) {
  const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const base = tens[Math.floor(n / 10)];
  const word = ordinals[n] ?? (base ? (n % 10 ? base + "-" + ordinals[n % 10] : base.slice(0, -1) + "ieth") : String(n));
  return word + " log";
}
const galleries = illustrated.map(entry => entry.images.map(image => ({
  ...argoPhoto({ ...entry, image }), subtitle: caption(entries.length - entries.indexOf(entry)),
})));

// Reflected neighbours round the outward wall. The two diagonal neighbours
// leave an angled shoulder that interlocks with the preceding and next lens.
function field(index: number, size: number) {
  const side = index % 2 ? -1 : 1;
  const centers = [50,50, 10,-9, 10,109, 136,50, 103,-23, 103,123, -44,50];
  return {
    centers: centers.map((v, i) => (i % 2 ? v : 50 + side * (v - 50)) * size / 100),
    gap: size * .046,
    smoothness: size * .31,
  };
}

function journalCell(index: number) {
  const layout = field(index, 100);
  const points = Array.from({ length: 96 }, (_, i) => {
    const angle = i * Math.PI / 48;
    const x = Math.cos(angle), y = Math.sin(angle);
    let lo = 0, hi = 50;
    for (let j = 0; j < 10; j++) {
      const r = (lo + hi) / 2;
      if (lensDistance(layout, 0, 50+x*r, 50+y*r) < 0) lo = r;
      else hi = r;
    }
    return (50+x*lo).toFixed(2) + "% " + (50+y*lo).toFixed(2) + "%";
  });
  return "polygon(" + points.join(",") + ")";
}
const outlines = [journalCell(0), journalCell(1)];

export function ArgoBuildLog() {
  const { log } = useSettings(argoSettings);
  const [zoom, show] = useState<number | null>(null);
  const [slide, select] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<LensScene | null>(null);
  const create = useCallback((element: HTMLCanvasElement) => {
    const lenses = createLensScene(element, sources);
    scene.current = lenses;
    const container = element.parentElement!;
    const buttons = Array.from(container.querySelectorAll<HTMLElement>(".argo-lens"));
    const captions = Array.from(container.querySelectorAll<HTMLElement>(".argo-caption"));
    const targets = [...buttons, ...captions];
    let strips: { target: HTMLElement; top: number; height: number }[] = [];
    let lastAxis = NaN;
    let lastRadius = NaN;

    function project(still: boolean) {
      const height = element.clientHeight;
      if (!height) return;
      const axis = height / 2 - container.getBoundingClientRect().top;
      const bend = still ? 0 : argoSettings.get().log.curvature;
      const radius = height / (2 * Math.max(.001, bend));
      if (axis === lastAxis && radius === lastRadius) return;
      lastAxis = axis;
      lastRadius = radius;
      lenses.setDrum(axis, radius, height);
      // The glass samples the cylinder per pixel. Fit each DOM target to
      // the same arc endpoints so scrolling and keyboard focus stay native.
      const arc = (y: number) => radius * Math.sin(Math.max(-Math.PI/2, Math.min(Math.PI/2, y / radius)));
      for (const strip of strips) {
        const y = strip.top - axis;
        if (Math.abs(y + strip.height / 2) > height * .8 + strip.height / 2) {
          strip.target.style.removeProperty("--arc");
          continue;
        }
        const start = arc(y);
        const scale = (arc(y + strip.height) - start) / strip.height;
        strip.target.style.transformOrigin = "center top";
        strip.target.style.setProperty("--arc", "translateY(" + (start - y) + "px) scaleY(" + scale + ")");
      }
    }

    const measure = () => {
      for (const target of targets) target.style.removeProperty("--arc");
      const bounds = container.getBoundingClientRect();
      element.style.width = bounds.width + "px";
      strips = targets.map(target => {
        const rect = target.getBoundingClientRect();
        return { target, top: rect.top - bounds.top, height: rect.height || 1 };
      });
      lastAxis = NaN;
      const cells = buttons.map((button, photoIndex) => {
        const rect = button.getBoundingClientRect();
        return {
          x: rect.left - bounds.left, y: rect.top - bounds.top, width: rect.width, height: rect.height,
          photoIndex, field: field(Number(button.dataset.side), rect.width),
        };
      });
      lenses.setLayout({ cells, centers: [], gap: 0, smoothness: 0 });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    buttons.forEach(button => observer.observe(button));
    measure();
    lenses.reveal();
    return {
      ...lenses,
      frame(tick: Parameters<LensScene["frame"]>[0]) {
        project(tick.still);
        lenses.frame(tick);
      },
      dispose() {
        observer.disconnect();
        for (const target of targets) target.style.removeProperty("--arc");
        lenses.dispose();
        scene.current = null;
      },
    };
  }, []);
  const status = useScene(canvas, create, { maxPixels: 3500000 });
  return (
    <>
      <section className="argo-journal" aria-label="Build log" style={{ maxWidth: log.width, "--note-gap": log.spacing + "rem" }}>
        <canvas aria-hidden="true" ref={canvas} hidden={status === "failed"} />
        {entries.map((entry, index) => {
          const photo = illustrated.indexOf(entry);
          return (
            <article key={entry.key}>
              {entry.image && (
                <button className="argo-lens" data-side={index % 2} type="button" aria-label={entry.title}
                  style={{ clipPath: outlines[index % 2], backgroundImage: status === "failed" ? "url(" + entry.image + ")" : undefined }}
                  onPointerEnter={() => scene.current?.setActive([photo])}
                  onPointerLeave={() => scene.current?.setActive([])}
                  onFocus={() => scene.current?.setActive([photo])}
                  onBlur={() => scene.current?.setActive([])}
                  onClick={() => { select(0); show(photo); }} />
              )}
              <div className="argo-caption">
                <span>{caption(entries.length - index)}</span>
                <h2>{entry.title}</h2>
                <div className="argo-prose" dangerouslySetInnerHTML={{ __html: entry.image ? entry.summaryHtml : entry.bodyHtml }} />
              </div>
            </article>
          );
        })}
      </section>
      {zoom !== null && <Lightbox bodyFont="ClashDisplay" images={galleries[zoom]} title="Log" index={slide} onIndexChange={select} onClose={() => show(null)} />}
    </>
  );
}

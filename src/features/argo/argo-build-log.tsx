"use client";

import { useEffect, useRef, useState } from "react";
import { argoPageTitles } from "@/lib/content";
import { useSettings } from "@/lib/toolbox/settings";
import { buildLog } from "./content";
import { mountGlassThumb } from "./glass-thumbs";
import { argoSettings } from "./settings";

const title = argoPageTitles.log ?? "Log";
const DEFAULT_IMAGE = "/images/gallery/gallery_1_thumb.webp";
const { entries } = buildLog;

/** An entry's picture behind a round lens of liquid glass, or the plain picture where WebGL is unavailable. */
function GlassThumb({ src, hovered }: { src: string; hovered: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const glass = useRef<ReturnType<typeof mountGlassThumb>>(null);
  const [plain, setPlain] = useState(false);

  useEffect(() => {
    if (!canvas.current) return;
    const mounted = mountGlassThumb(canvas.current, src, () => setPlain(true));
    glass.current = mounted;
    if (!mounted) setPlain(true);
    return () => {
      mounted?.dispose();
      glass.current = null;
    };
  }, [src]);

  useEffect(() => glass.current?.setHovered(hovered), [hovered]);

  return (
    <div className="argo-log__thumb">
      {/* eslint-disable-next-line @next/next/no-img-element -- the still shown when the glass cannot be drawn */}
      {plain ? <img src={src} alt="" loading="lazy" /> : <canvas ref={canvas} aria-hidden="true" />}
    </div>
  );
}

/**
 * The build log: every iteration with its date, a glass thumbnail and the
 * entry's text, newest first. Pointing at (or touching) an entry stirs its
 * glass.
 */
export function ArgoBuildLog() {
  const { log } = useSettings(argoSettings);
  const [hovered, setHovered] = useState<string | null>(null);

  if (entries.length === 0) return null;

  return (
    <div
      className="argo-log"
      style={{
        "--log-width": `${log.width}px`,
        "--log-thumb": `${log.thumb}px`,
        "--log-spacing": `${log.spacing}rem`,
      }}
    >
      <header className="argo-head">
        <h1>{title}</h1>
        <span>
          {entries.length} {entries.length === 1 ? "iteration" : "iterations"} · last updated {buildLog.lastUpdatedLabel}
        </span>
      </header>

      {entries.map((entry) => (
        <article
          key={entry.key}
          className="argo-log__entry"
          onPointerEnter={() => setHovered(entry.key)}
          onPointerLeave={() => setHovered((current) => (current === entry.key ? null : current))}
        >
          <GlassThumb src={entry.image || DEFAULT_IMAGE} hovered={hovered === entry.key} />
          <div className="argo-log__copy">
            <span className="argo-kicker">{entry.dateLabel}</span>
            <h2>{entry.title}</h2>
            <div className="argo-prose" dangerouslySetInnerHTML={{ __html: entry.bodyHtml }} />
          </div>
        </article>
      ))}
    </div>
  );
}

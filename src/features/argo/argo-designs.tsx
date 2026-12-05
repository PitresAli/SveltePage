"use client";

import { type PointerEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import { argoPageTitles } from "@/lib/content";
import { useSettings } from "@/lib/toolbox/settings";
import { ArrowControl } from "./arrow-control";
import { argoDesigns } from "./content";
import { argoSettings } from "./settings";

const title = argoPageTitles.designs ?? "Designs";
const total = argoDesigns.length;
/** Arrow keys belong to these when they have focus. */
const OWN_KEYS = ".toolbox, input, select, textarea, dialog, [contenteditable]";

/**
 * The design decisions, one at a time and in order: the arrows either side,
 * the arrow keys, a sideways swipe or the segments under the card move
 * between them, wrapping round at the ends.
 */
export function ArgoDesigns() {
  const { designs } = useSettings(argoSettings);
  const [index, setIndex] = useState(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const active = argoDesigns[index];

  const step = (direction: number) => setIndex((current) => (current + direction + total) % total);

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || (event.target instanceof Element && event.target.closest(OWN_KEYS))) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function onPointerDown(event: PointerEvent) {
    swipe.current = event.pointerType === "mouse" ? null : { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event: PointerEvent) {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    // Sideways and clearly so: a vertical drag is the page scrolling.
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
  }

  if (!active) return null;

  return (
    <div
      className="argo-designs"
      style={{
        "--designs-width": `${designs.width}px`,
        "--design-height": `${designs.imageHeight}svh`,
        "--design-radius": `${designs.radius}px`,
        "--design-fade": `${designs.fade}ms`,
        "--arrow-size": `${designs.arrow}px`,
      }}
    >
      <header className="argo-head">
        <h1>{title}</h1>
        <span>{total} in order</span>
      </header>

      <div className="argo-designs__story" role="group" aria-roledescription="carousel" aria-label={title}>
        <ArrowControl direction="prev" label="Previous design" onClick={() => step(-1)} />

        <div
          className="argo-designs__viewport"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipe.current = null)}
        >
          <article key={active.id} className="argo-design" aria-live="polite">
            {/* eslint-disable-next-line @next/next/no-img-element -- sized by its own proportions inside a height limit */}
            <img className="argo-design__image" src={active.image} alt={active.title} decoding="async" draggable={false} />
            <div className="argo-design__copy">
              <span className="argo-kicker">{active.dateLabel}</span>
              <h2>{active.title}</h2>
              {active.bodyHtml && <div className="argo-prose" dangerouslySetInnerHTML={{ __html: active.bodyHtml }} />}
            </div>
          </article>
        </div>

        <ArrowControl direction="next" label="Next design" onClick={() => step(1)} />
      </div>

      <div className="argo-designs__progress" role="group" aria-label="Select design">
        {argoDesigns.map((design, i) => (
          <button
            key={design.id}
            type="button"
            aria-label={`Show design ${i + 1}`}
            aria-current={i === index || undefined}
            // The pointer type keeps a touch from counting as a hover.
            onPointerEnter={(event) => event.pointerType === "mouse" && setIndex(i)}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>

      <p className="argo-designs__hint">use arrows or swipe to move through the design decisions</p>
    </div>
  );
}

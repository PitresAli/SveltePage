"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Lightbox } from "@/components/lightbox";
import { useHorizontalSwipe } from "@/components/use-horizontal-swipe";
import { argoPageTitles } from "@/lib/content";
import { useSettings } from "@/lib/toolbox/settings";
import { ArrowControl } from "./arrow-control";
import { argoDesigns, argoPhoto } from "./content";
import { argoSettings } from "./settings";

const title = argoPageTitles.designs ?? "Designs";
const total = argoDesigns.length;
const images = argoDesigns.map(argoPhoto);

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
  const [expanded, setExpanded] = useState(false);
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

  const swipe = useHorizontalSwipe(step, {
    onTap(event) {
      if (event.target instanceof Element && event.target.closest(".argo-zoom")) setExpanded(true);
    },
  });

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

        <div className="argo-designs__viewport" {...swipe}>
          {/* Keep the button mounted through a swipe so touchend and focus stay on it. */}
          <article className="argo-design" aria-live="polite">
            <button type="button" className="argo-zoom" aria-label="Enlarge design" onClick={() => setExpanded(true)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- sized by its own proportions inside a height limit */}
              <img className="argo-design__image" src={active.image} alt={active.title} decoding="async" draggable={false} />
            </button>
            <div key={active.id} className="argo-design__copy">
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
            onClick={() => setIndex(i)}
          />
        ))}
      </div>

      {expanded && (
        <Lightbox images={images} displayFont="var(--font-pavanam)" title={title} index={index} loop onIndexChange={setIndex} onClose={() => setExpanded(false)} />
      )}
      <p className="argo-designs__hint">use arrows or swipe to move through the design decisions</p>
    </div>
  );
}

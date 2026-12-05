"use client";

import { type PointerEvent, useCallback, useRef } from "react";
import { usePageReady } from "@/components/navigation";
import { PageHeader } from "@/components/page-header";
import { SceneGrade } from "@/components/scene-grade";
import { Toolbox } from "@/components/toolbox";
import { aboutContent } from "@/lib/content";
import { useScene } from "@/lib/render/use-scene";
import { useSettings } from "@/lib/toolbox/settings";
import { aboutGrade, aboutSettings, aboutToolbox } from "./settings";
import { createSkyScene, type SkyScene } from "./sky-scene";
import { usePaging } from "./use-paging";
import "./about.css";

const paragraphs = aboutContent.paragraphs.map((paragraph) => paragraph.text);

/**
 * The about page: the essay, one paragraph at a time, floating in a slowly
 * turning sky. Wheel, swipe, arrow keys or the dots move between paragraphs;
 * dragging looks around the sky (sideways only with a finger, since up and
 * down is the swipe that turns the page).
 */
export function About() {
  const { text, turn } = useSettings(aboutSettings);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sky = useRef<SkyScene | null>(null);
  const drag = useRef<{ pointer: number; x: number; y: number; touch: boolean } | null>(null);

  const createScene = useCallback(async (element: HTMLCanvasElement, signal: AbortSignal) => {
    sky.current = await createSkyScene(element, signal);
    return sky.current;
  }, []);
  const status = useScene(canvas, createScene);
  usePageReady(status !== "pending");

  const { active, goTo } = usePaging(paragraphs.length, stage);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    const touch = event.pointerType === "touch";
    // Buttons keep their clicks, and a mouse over the text selects it.
    if (event.target.closest(touch ? "button" : "button, p")) return;
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, touch };
    if (!touch) event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.dragging = "true";
  }

  function onPointerMove(event: PointerEvent) {
    const current = drag.current;
    if (current?.pointer !== event.pointerId) return;
    sky.current?.look(event.clientX - current.x, current.touch ? 0 : event.clientY - current.y);
    current.x = event.clientX;
    current.y = event.clientY;
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
  }

  return (
    <main
      className="about"
      style={{
        "--about-size": text.size,
        "--about-width": `${text.width}rem`,
        "--about-leading": text.leading,
        "--about-weight": text.weight,
        "--about-fade": text.fade,
        "--about-shadow": text.shadow,
        "--about-edge": `${text.edge}%`,
        "--about-offset": `${text.offset}rem`,
        "--about-travel": `${turn.travel}rem`,
        "--about-turn": turn.duration,
        "--about-dot": `${turn.dots}rem`,
      }}
    >
      <Toolbox title="About toolbox" settings={aboutToolbox} />
      <PageHeader title="about" />

      <SceneGrade settings={aboutGrade} className="about__scene">
        <canvas ref={canvas} className="about__sky" aria-hidden="true" />
        {status === "failed" && (
          // eslint-disable-next-line @next/next/no-img-element -- a single frame of the sky, shown only when WebGL is unavailable
          <img className="about__sky" src="/sky/default-sky-still.webp" alt="" />
        )}
      </SceneGrade>

      <div
        ref={stage}
        className="about__stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <div className="about__slot">
          {paragraphs.map((paragraph, index) => (
            <div
              key={index}
              className="about__para"
              data-state={index === active ? "active" : index < active ? "past" : "ahead"}
              aria-hidden={index !== active}
            >
              <div>
                <p>{paragraph}</p>
              </div>
            </div>
          ))}
        </div>

        <nav className="about__dots" aria-label="Sections">
          {paragraphs.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Go to paragraph ${index + 1}`}
              aria-current={index === active}
              onClick={() => goTo(index)}
            />
          ))}
        </nav>
      </div>
    </main>
  );
}

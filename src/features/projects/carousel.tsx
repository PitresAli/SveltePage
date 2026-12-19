"use client";

import type { CSSProperties } from "react";
import type { Project } from "@/lib/content";
import { useDevice } from "@/lib/render/device";
import { useSettings } from "@/lib/toolbox/settings";
import { BackdropDisc, Cover } from "./cover";
import { angleFor, type Frame, type Mode, positionFor } from "./layout";
import { projectsSettings } from "./settings";

/** The smallest an arrow may be drawn on a touch screen, in real pixels. */
const MIN_TOUCH_TARGET = 48;

const CHEVRONS = { up: "M7 14.5l5-5 5 5", down: "M7 9.5l5 5 5-5", left: "M14.5 7l-5 5 5 5", right: "M9.5 7l5 5-5 5" };

function Arrow({
  direction,
  label,
  disabled,
  onClick,
}: {
  direction: keyof typeof CHEVRONS;
  label: string;
  disabled: boolean;
  onClick(): void;
}) {
  return (
    <button type="button" className="carousel__arrow" data-direction={direction} aria-label={label} disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={CHEVRONS[direction]} />
      </svg>
    </button>
  );
}

/**
 * The arc of covers: the projects in the middle, plain glass discs filling out
 * both ends, and the arrows. Purely a view of `spotlight`; the scroller
 * decides which project that is.
 */
export function Carousel({
  projects,
  spotlight,
  mode,
  frame,
  playing,
  startOpen,
  onStep,
  onSelect,
  onOpen,
  onLoaded,
  spotlightGlowRgb,
}: {
  projects: readonly Project[];
  spotlight: number;
  mode: Mode;
  frame: Frame;
  /** False keeps the spotlight cover shut until the page's intro starts. */
  playing: boolean;
  /** The spotlight cover starts open: the visitor is back from that project's page. */
  startOpen: boolean;
  onStep(by: number): void;
  onSelect(index: number): void;
  onOpen(project: Project): void;
  /** The cover that was in the spotlight when the page opened can be drawn. */
  onLoaded(): void;
  spotlightGlowRgb: string;
}) {
  const settings = useSettings(projectsSettings);
  const { hasTouch } = useDevice();
  const { covers, glow, motion, playback, physics } = settings;
  const arc = settings[mode];
  const widescreen = mode === "widescreen";

  /** The slot `distance` steps from the spotlight: position on the arc, tilt along it, stacking and light falloff. */
  function slot(distance: number): CSSProperties {
    const angle = angleFor(distance, arc);
    const { x, y } = positionFor(angle, frame.layout, arc, mode);
    const fit = widescreen ? 1 : Math.min(1, frame.layout.width / 550, frame.layout.height / 1080);
    const scale = fit * (distance === 0 ? arc.spotlightScale : 1);
    const absDist = Math.abs(distance);
    const brightness = distance === 0 ? 1 : Math.max(0.14, 1 - Math.min(1, absDist * 0.22) * physics.arcFalloff);
    const saturation = distance === 0 ? 1 : Math.max(0.15, 1 - Math.min(1, absDist * 0.28) * physics.arcFalloff);
    const blur = distance === 0 ? 0 : Math.min(8, Math.max(0, absDist - 0.15) * physics.arcBlur);
    const filter =
      distance === 0 || (physics.arcFalloff === 0 && blur === 0)
        ? undefined
        : `brightness(${brightness.toFixed(3)}) saturate(${saturation.toFixed(3)})${blur > 0.05 ? ` blur(${blur.toFixed(2)}px)` : ""}`;
    return {
      transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) translate(-50%, -50%) rotate(${arc.rotation - angle}deg) scale(${scale})`,
      zIndex: distance === 0 ? 100 : Math.round(50 - Math.abs(angle)),
      filter,
    };
  }

  const backdrop = Array.from({ length: covers.backdrop }, (_, index) => index + 1);
  const canGoBack = spotlight > 0;
  const canGoOn = spotlight < projects.length - 1;
  const arrowSize = Math.max(42, (hasTouch ? MIN_TOUCH_TARGET : 40) / frame.scale);

  return (
    <div
      className="carousel"
      data-mode={mode}
      style={{
        width: frame.layout.width,
        height: frame.layout.height,
        transform: `translate(-50%, -50%) scale(${frame.scale})`,
        "--disc-axis": arc.rotation + "deg",
        "--cover-width": `${covers.width}px`,
        "--collapsed-height": `${covers.collapsedHeight}px`,
        "--expanded-height": `${covers.expandedHeight}px`,
        "--backdrop-opacity": covers.backdropOpacity,
        "--backdrop-grayscale": covers.backdropGrayscale,
        "--cover-transition": `${playback.transition}s`,
        "--carousel-duration": `${motion.carousel}s`,
        "--glow-opacity": glow.opacity,
        "--glow-blur": `${glow.blur}px`,
        "--glow-reach": `${glow.reach}px`,
        "--spotlight-glow-rgb": spotlightGlowRgb,
        "--disc-sheen": physics.discSheen,
        "--arrow-size": `${arrowSize}px`,
        "--arrow-position": `${arc.arrows * 100}%`,
      }}
    >
      {projects.length > 1 && (
        <div className="carousel__arrows">
          {widescreen ? (
            <>
              <Arrow direction="up" label="Next project" disabled={!canGoOn} onClick={() => onStep(1)} />
              <Arrow direction="down" label="Previous project" disabled={!canGoBack} onClick={() => onStep(-1)} />
            </>
          ) : (
            <>
              <Arrow direction="left" label="Next project" disabled={!canGoOn} onClick={() => onStep(1)} />
              <Arrow direction="right" label="Previous project" disabled={!canGoBack} onClick={() => onStep(-1)} />
            </>
          )}
        </div>
      )}

      {backdrop.map((step) => (
        <BackdropDisc key={`before-${step}`} style={slot(-step - spotlight)} />
      ))}
      {projects.map((project, index) => (
        <Cover
          key={project.slug}
          project={project}
          distance={index - spotlight}
          playing={playing}
          startOpen={startOpen && index === spotlight}
          spinnable={widescreen}
          style={slot(index - spotlight)}
          neighborRim={Math.abs(index - spotlight) === 1 ? physics.arcRimLight : 0}
          onSelect={() => (index === spotlight ? onOpen(project) : onSelect(index))}
          onLoaded={index === spotlight ? onLoaded : undefined}
        />
      ))}
      {backdrop.map((step) => (
        <BackdropDisc key={`after-${step}`} style={slot(projects.length - 1 + step - spotlight)} />
      ))}
    </div>
  );
}

"use client";

import { type ReactNode, useId } from "react";
import { rgb } from "@/lib/toolbox/schema";
import { useSettings } from "@/lib/toolbox/settings";
import type { GradeSettings } from "@/lib/toolbox/shared";

/**
 * Wraps a page's scene and grades everything inside it: exposure, tone,
 * channel balance, split toning, vignette and film grain, all driven by the
 * page's Grade tab. The toolbox and header sit outside it, so they stay
 * neutral while the scene is graded.
 *
 * A CSS filter makes this element the containing block for `position: fixed`
 * descendants, so position the scene's layers with `absolute` inside it.
 * With the grade at its defaults no filter is applied at all.
 */
export function SceneGrade({
  settings,
  className,
  children,
}: {
  settings: GradeSettings;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const { grade, tone, channels, split, lens } = useSettings(settings);

  const exposure = 2 ** grade.exposure * tone.gain;
  const red = Math.max(0.05, exposure * channels.red * (1 + channels.temperature * 0.18 + channels.tint * 0.07));
  const green = Math.max(0.05, exposure * channels.green * (1 - channels.tint * 0.14));
  const blue = Math.max(0.05, exposure * channels.blue * (1 - channels.temperature * 0.18 + channels.tint * 0.07));
  const gamma = 1 / Math.max(0.05, tone.gamma);
  const saturation = Math.max(0, grade.saturation * (1 + grade.vibrance * 0.5));
  const transfers = red !== 1 || green !== 1 || blue !== 1 || gamma !== 1 || tone.lift !== 0;
  const neutral =
    !transfers &&
    grade.brightness === 1 &&
    grade.contrast === 1 &&
    saturation === 1 &&
    grade.hue === 0 &&
    grade.sepia === 0;

  const filter =
    grade.enabled && !neutral
      ? `${transfers ? `url(#${id}-grade) ` : ""}brightness(${grade.brightness}) contrast(${grade.contrast}) saturate(${saturation}) hue-rotate(${grade.hue}deg) sepia(${grade.sepia})`
      : undefined;

  const vignetteStart = Math.round(lens.vignetteSize * 75);
  const vignetteMid = Math.min(99, Math.round(vignetteStart + (100 - vignetteStart) * lens.vignetteSoftness));
  const tint = (hex: string, amount: number) => `rgb(${rgb(hex).map((channel) => Math.round(channel * 255))} / ${amount})`;

  return (
    <div className={className} style={{ filter }}>
      {children}
      {grade.enabled && (
        <div className="scene-grade" aria-hidden="true">
          <svg width="0" height="0">
            <defs>
              <filter id={`${id}-grade`} colorInterpolationFilters="sRGB">
                <feComponentTransfer>
                  <feFuncR type="gamma" amplitude={red} exponent={gamma} offset={tone.lift} />
                  <feFuncG type="gamma" amplitude={green} exponent={gamma} offset={tone.lift} />
                  <feFuncB type="gamma" amplitude={blue} exponent={gamma} offset={tone.lift} />
                </feComponentTransfer>
              </filter>
              <filter id={`${id}-noise`} x="-20%" y="-20%" width="140%" height="140%">
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency={Math.max(0.08, 0.72 / lens.grainSize)}
                  numOctaves="3"
                  seed="19"
                  stitchTiles="stitch"
                />
                <feColorMatrix type="saturate" values="0" />
              </filter>
            </defs>
          </svg>
          {(split.highlightAmount > 0 || split.shadowAmount > 0) && (
            <div
              style={{
                mixBlendMode: "color",
                background: `linear-gradient(to bottom, ${tint(split.highlight, split.highlightAmount)} 0%, transparent 47%, ${tint(split.shadow, split.shadowAmount)} 100%)`,
              }}
            />
          )}
          {tone.fade > 0 && <div style={{ background: "#a6a09a", mixBlendMode: "screen", opacity: tone.fade * 0.22 }} />}
          {lens.vignette > 0 && (
            <div
              style={{
                background: `radial-gradient(ellipse at center, transparent ${vignetteStart}%, rgb(0 0 0 / ${lens.vignette * 0.45}) ${vignetteMid}%, rgb(0 0 0 / ${lens.vignette}) 100%)`,
              }}
            />
          )}
          {lens.grain > 0 && (
            <div style={{ mixBlendMode: "overlay", opacity: lens.grain * 0.32, filter: `url(#${id}-noise)` }} />
          )}
        </div>
      )}
    </div>
  );
}

import type { Tick } from "@/lib/render/ticker";
import type { Scene } from "@/lib/render/use-scene";
import { projectsSettings } from "./settings";

// Same spectral classes (O, B, A, F, G, K, M) as the Contacts starfield.
const SPECTRAL = [
  "rgb(155, 176, 255)",
  "rgb(170, 191, 255)",
  "rgb(202, 215, 255)",
  "rgb(248, 247, 255)",
  "rgb(255, 244, 234)",
  "rgb(255, 210, 161)",
] as const;

type Star = {
  x: number;
  y: number;
  size: number;
  speedFactor: number;
  baseOpacity: number;
  phase: number;
  frequency: number;
  colorIndex: number;
};

function random(index: number, channel: number) {
  const value = Math.sin((index + 1) * 127.1 + channel * 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

/**
 * Lightweight transparent-canvas starfield for the Projects page backdrop.
 * Reuses the Contacts star distribution while staying decoupled from Contacts
 * settings so Projects can tune density, drift and opacity independently.
 */
export function createProjectStarField(canvas: HTMLCanvasElement): Scene {
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) throw new Error("2D canvas is unavailable");

  let width = 1;
  let height = 1;
  let density = -1;
  let stars: Star[] = [];
  let paintedAt = 0;
  let dirty = true;

  function generate(count: number) {
    const clamped = Math.max(0, Math.round(count));
    stars = Array.from({ length: clamped }, (_, index) => ({
      x: random(index, 0),
      y: random(index, 1),
      size: Math.pow(random(index, 2), 4) * 1.45 + 0.2,
      speedFactor: 0.6 + 0.8 * ((Math.pow(random(index, 2), 4) * 1.45) / 1.45),
      baseOpacity: 0.22 + random(index, 3) * 0.78,
      phase: random(index, 6) * Math.PI * 2,
      frequency: random(index, 7) * 0.5 + 0.5,
      colorIndex: random(index, 4) < 0.42 ? Math.floor(random(index, 5) * SPECTRAL.length) : 3,
    }));
    density = clamped;
    dirty = true;
  }

  return {
    resize(nextWidth, nextHeight) {
      width = Math.max(1, nextWidth);
      height = Math.max(1, nextHeight);
      dirty = true;
    },
    frame(tick: Tick) {
      const { starsDensity, starsSpeed, starsOpacity } = projectsSettings.get().backdrop;
      if (Math.round(starsDensity) !== density) generate(starsDensity);

      const interval = Math.abs(starsSpeed) > 0.001 ? 1000 / 30 : 1000 / 12;
      if (!dirty && tick.timestamp - paintedAt < interval) return true;
      paintedAt = tick.timestamp;
      dirty = false;

      context.clearRect(0, 0, width, height);
      if (starsOpacity <= 0.001 || stars.length === 0) return false;

      const time = tick.elapsed * 0.001;
      for (let group = 0; group < SPECTRAL.length; group++) {
        context.fillStyle = SPECTRAL[group];
        for (const star of stars) {
          if (star.colorIndex !== group) continue;
          const twinkle = Math.sin(star.phase + time * star.frequency * 1.1) * 0.28;
          const alpha = Math.max(0, Math.min(1, star.baseOpacity + twinkle));
          if (alpha <= 0.01) continue;
          const drift = time * starsSpeed * 0.01 * star.speedFactor;
          const px = (((star.x + drift) % 1) + 1) % 1 * width;
          const py = star.y * height;

          if (star.size > 1.15) {
            context.globalAlpha = alpha * 0.3;
            context.beginPath();
            context.arc(px, py, star.size * 2.1, 0, Math.PI * 2);
            context.fill();
          }
          context.globalAlpha = alpha;
          context.beginPath();
          context.arc(px, py, star.size, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
      return true;
    },
    dispose() {
      stars = [];
    },
  };
}

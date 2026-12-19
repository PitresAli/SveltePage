import type { Tick } from "@/lib/render/ticker";
import type { Scene } from "@/lib/render/use-scene";
import { contactSettings, type ContactValues } from "./settings";

/**
 * The night sky behind the globe: a few thousand twinkling, slowly drifting
 * stars on a 2D canvas. Ported from the original RealisticStarField, with two
 * savings: stars are drawn grouped by colour (brightness through
 * `globalAlpha`, so no colour strings are built per star), and the sky is only
 * repainted as often as its slow motion can be seen to change.
 */

// Spectral classes (O, B, A, F, G, K, M) approximated.
const SPECTRAL = [
  [155, 176, 255], // O/B: blue
  [170, 191, 255], // A: blue-white
  [202, 215, 255], // F: white
  [248, 247, 255], // G: yellow-white
  [255, 244, 234], // K: pale yellow-orange
  [255, 210, 161], // M: orange-red
] as const;

type Star = { x: number; y: number; size: number; speedFactor: number; baseOpacity: number; phase: number; frequencyFactor: number };

// Stable indexed noise keeps every star at the same normalised coordinate:
// resizing only changes the projection, never the generated sky.
function random(index: number, channel: number) {
  const value = Math.sin((index + 1) * 127.1 + channel * 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

/** A spectral colour after the Hue and Saturation controls. */
function gradeStar([red, green, blue]: readonly [number, number, number], hue: number, saturation: number) {
  const angle = (hue * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle) / Math.sqrt(3);
  const channels = [red, green, blue];
  const mean = (red + green + blue) / 3;
  const rotated = channels.map((value, i) => value * cos + (channels[(i + 2) % 3] - channels[(i + 1) % 3]) * sin + mean * (1 - cos));
  const luma = rotated[0] * 0.2126 + rotated[1] * 0.7152 + rotated[2] * 0.0722;
  const [r, g, b] = rotated.map((value) => Math.round(Math.max(0, Math.min(255, luma + (value - luma) * saturation))));
  return `rgb(${r}, ${g}, ${b})`;
}

export function createStarField(canvas: HTMLCanvasElement): Scene {
  const found = canvas.getContext("2d", { alpha: false });
  if (!found) throw new Error("2D canvas is unavailable");
  const context = found;

  let stars: ContactValues["stars"] | null = null;
  /** One list of stars per spectral colour. */
  let groups: { color: string; stars: Star[] }[] = [];
  let width = 1;
  let height = 1;
  let sky: CanvasGradient | null = null;
  let dirty = true;
  let paintedAt = 0;

  function generate(settings: ContactValues["stars"]) {
    groups = SPECTRAL.map((color) => ({ color: gradeStar(color, settings.hue, settings.saturation), stars: [] }));
    const count = Math.max(0, Math.round(settings.density));
    for (let index = 0; index < count; index++) {
      const colorIndex = random(index, 4) < settings.colorVariation ? Math.floor(random(index, 5) * SPECTRAL.length) : 3;
      const size = Math.pow(random(index, 2), 4) * 1.5 + 0.2;
      groups[colorIndex].stars.push({
        x: random(index, 0),
        y: random(index, 1),
        size,
        speedFactor: 0.6 + 0.8 * ((size - 0.2) / 1.5),
        baseOpacity: settings.minBrightness + random(index, 3) * (settings.maxBrightness - settings.minBrightness),
        phase: random(index, 6) * Math.PI * 2,
        frequencyFactor: random(index, 7) * 0.5 + 0.5,
      });
    }
  }

  function paintSky(settings: ContactValues["stars"]) {
    sky = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * 0.8);
    sky.addColorStop(0, settings.skyCentre);
    sky.addColorStop(1, settings.skyEdge);
  }

  function drawStar(x: number, y: number, size: number, big: boolean, opacity: number) {
    if (big) {
      context.globalAlpha = opacity * 0.35;
      context.beginPath();
      context.arc(x, y, size * 2.2, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = opacity;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fill();
  }

  /**
   * How long the sky can go without repainting before the change would show:
   * a third of a pixel of drift or a fiftieth of full brightness, whichever
   * comes first. Twelve to sixty times a second.
   */
  function repaintInterval(settings: ContactValues["stars"]) {
    const drift = Math.abs(settings.speedX) * 0.01 * 1.4 * width;
    const twinkle = settings.twinkleIntensity * settings.twinkleSpeed * 3;
    const seconds = Math.min(drift > 0 ? 0.35 / drift : Infinity, twinkle > 0 ? 0.02 / twinkle : Infinity);
    return Math.min(1000 / 12, Math.max(1000 / 60, seconds * 1000));
  }

  function frame(tick: Tick) {
    const settings = contactSettings.get().stars;
    if (settings !== stars) {
      stars = settings;
      generate(settings);
      paintSky(settings);
      dirty = true;
    }
    const moving = !tick.still && ((settings.twinkleIntensity > 0 && settings.twinkleSpeed > 0) || Math.abs(settings.speedX) > 0.00001);
    // A little early is better than a whole frame late.
    const due = moving && tick.elapsed - paintedAt >= repaintInterval(settings) - 4;
    if (!dirty && !due) return;
    dirty = false;
    paintedAt = tick.elapsed;

    context.globalAlpha = 1;
    context.fillStyle = sky ?? "#000";
    context.fillRect(0, 0, width, height);

    const time = tick.elapsed * 0.001;
    for (const group of groups) {
      context.fillStyle = group.color;
      for (const star of group.stars) {
        const twinkle = Math.sin(star.phase + time * star.frequencyFactor * settings.twinkleSpeed * 3) * settings.twinkleIntensity;
        const opacity = Math.max(0, Math.min(1, star.baseOpacity + twinkle));
        if (opacity <= 0) continue;
        const drift = time * settings.speedX * 0.01 * star.speedFactor;
        const px = ((((star.x + drift) % 1) + 1) % 1) * width;
        const py = star.y * height;
        const size = star.size * settings.size;
        // The halo threshold stays on the unscaled size, so "Star size" does not change which stars glow.
        const big = star.size > 1.2;
        drawStar(px, py, size, big, opacity);
        // Stars leaving one edge are already arriving at the other.
        if (px < 15) drawStar(px + width, py, size, big, opacity);
        else if (px > width - 15) drawStar(px - width, py, size, big, opacity);
      }
    }
  }

  return {
    frame,
    resize(pixelWidth, pixelHeight, pixelRatio) {
      // Draw in CSS pixels, as the original did, so star sizes do not depend on the display's density.
      width = pixelWidth / pixelRatio;
      height = pixelHeight / pixelRatio;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      if (stars) paintSky(stars);
      dirty = true;
    },
    dispose() {},
  };
}

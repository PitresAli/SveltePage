import { color, section, select, slider, toggle } from "@/lib/toolbox/schema";
import { createSettings } from "@/lib/toolbox/settings";
import { createGrade } from "@/lib/toolbox/shared";

/** The original layout engine's per-width defaults (its BREAKPOINTS table). */
const BREAKPOINTS = {
  desktop: { seed: 42, relaxation: 14, gap: 24, radius: 64, clearX: 0.5, clearY: 0.12, clearRadius: 0.15, spread: 0.85 },
  tablet: { seed: 77, relaxation: 12, gap: 20, radius: 48, clearX: 0.5, clearY: 0.1, clearRadius: 0.18, spread: 0.8 },
  phone: { seed: 13, relaxation: 10, gap: 8, radius: 32, clearX: 0.5, clearY: 0.08, clearRadius: 0.22, spread: 0.75 },
} as const;

export type Breakpoint = keyof typeof BREAKPOINTS;

/**
 * The layout is chosen by the width of the gallery, not by the toolbox's
 * desktop/mobile profile, because the original had three widths, not two.
 */
const layoutSection = (label: string, breakpoint: Breakpoint) => {
  const d = BREAKPOINTS[breakpoint];
  return section(
    label,
    {
      seed: slider("Arrangement (seed)", d.seed, 1, 200, 1),
      gap: slider("Gap between lenses (px)", d.gap, 0, 80, 1),
      // One lens alone is a circle four times this wide; between neighbours it rounds the corners.
      radius: slider("Corner softness / lens size (px)", d.radius, 8, 160, 1),
      relaxation: slider("Evenness (relaxation steps)", d.relaxation, 0, 40, 1),
      spread: slider("Initial spread", d.spread, 0.3, 1),
      clearX: slider("Title clearance centre X", d.clearX, 0, 1),
      clearY: slider("Title clearance centre Y", d.clearY, 0, 0.5),
      clearRadius: slider("Title clearance radius", d.clearRadius, 0, 0.6),
    },
    "Layout",
  );
};

const GLASS = "Glass";

export const picturesSettings = createSettings("pictures", {
  // His saved glass values (glass-effect-settings-v3). Controls the organic lens shader never reads are left out.
  refraction: section("Refraction (Snell's law)", {
    thickness: slider("Thickness", 29.5, 1, 80, 0.5),
    factor: slider("Factor", 1.27, 1, 3),
  }, GLASS),
  dispersion: section("Chromatic dispersion", {
    red: slider("Dispersion R", -0.1, -0.1, 0.1, 0.001),
    green: slider("Dispersion G", -0.1, -0.1, 0.1, 0.001),
    blue: slider("Dispersion B", -0.1, -0.1, 0.1, 0.001),
    base: slider("Base dispersion", 0, 0, 20, 0.1),
    hover: slider("Hover dispersion", 1.6, 0, 40, 0.1),
  }, GLASS),
  blur: section("Blur", {
    radius: slider("Blur radius", 1, 0, 60, 1),
  }, GLASS),
  fresnel: section("Fresnel reflection", {
    factor: slider("Fresnel factor", 0.6, 0, 2),
    hardness: slider("Fresnel hardness", 0.76, 0, 1),
  }, GLASS),
  glare: section("Glare", {
    factor: slider("Glare factor", 2, 0, 2),
    angle: slider("Glare angle", -0.79, -3.14, 3.14),
    convergence: slider("Glare convergence", 0.52, 0, 1),
    range: slider("Glare range", 74, 1, 100, 0.5),
    hardness: slider("Glare hardness", 0.07, 0, 1),
  }, GLASS),
  light: section("Shine and lighting", {
    shine: slider("Shine strength", 0.2, 0, 1),
    shineBias: slider("Shine bias", 0.5, 0, 1),
    lighting: slider("Lighting intensity", 0.31, 0, 2),
  }, GLASS),
  tint: section("Tint", {
    colour: color("Tint", "#fcc78c"),
    opacity: slider("Tint opacity", 0.2, 0, 1),
  }, GLASS),
  hover: section("Hover and tap", {
    brightness: slider("Brightness", 1.05, 1, 1.5, 0.01, 1.1),
    tintBoost: slider("Tint boost", 0.12, 0, 0.6),
    ease: slider("Ease (ms)", 200, 20, 1000, 10),
    preview: toggle("First tap previews, second opens", true),
    previewHold: slider("Preview lasts (ms)", 3000, 500, 10000, 100),
  }),
  entrance: section("Entrance", {
    stagger: slider("Stagger (ms)", 1600, 0, 4000, 50),
    fade: slider("Fade in (ms)", 1200, 0, 4000, 50),
    settle: slider("Glass settles (ms)", 270, 20, 2000, 10),
  }),
  vignette: section("Vignette", {
    inner: slider("Inner (%)", 79, 0, 100, 1),
    outer: slider("Outer (%)", 100, 0, 100, 1),
    opacity: slider("Opacity", 0.8, 0, 1, 0.05),
    width: slider("Width (%)", 75, 10, 150, 1),
    height: slider("Height (%)", 53, 10, 150, 1),
    opening: slider("Opening (ms)", 1500, 0, 5000, 50),
  }),
  stars: section("Star field", {
    // Off, as on the live site, where the idle star field is switched off.
    show: select("Show", "never", ["never", "behind the lenses", "when idle"]),
    opacity: slider("Opacity", 1, 0, 1),
    count: slider("Stars", 2500, 100, 6000, 100, 1500),
    size: slider("Star size", 1, 0.3, 3),
    distortion: slider("Edge distortion", 0.35, 0, 1),
    idle: slider("Idle after (s)", 30, 3, 120, 1),
  }),
  desktop: layoutSection("Wide (1024 px and up)", "desktop"),
  tablet: layoutSection("Medium (768 to 1023 px)", "tablet"),
  phone: layoutSection("Narrow (under 768 px)", "phone"),
});

export type PicturesValues = ReturnType<typeof picturesSettings.get>;

export const picturesGrade = createGrade("pictures");

export const picturesToolbox = [picturesSettings, picturesGrade] as const;

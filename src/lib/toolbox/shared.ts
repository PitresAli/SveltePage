import { color, section, select, slider, toggle } from "./schema";
import { createSettings } from "./settings";

/**
 * Settings that apply to the whole site and appear in every page's toolbox.
 */

/** How hard the scenes work. Read by `@/lib/render/device` and the ticker. */
export const renderSettings = createSettings("render", {
  render: section(
    "Rendering",
    {
      quality: select("Quality", "auto", ["auto", "low", "medium", "high"]),
      pixelRatio: slider("Max pixel ratio", 2, 0.5, 3, 0.1, 1.5),
      frameRate: select("Frame rate", "display", ["display", "60", "30"]),
      motion: toggle("Ambient motion", true),
      stats: toggle("Show frame rate", false),
    },
    "Render",
  ),
});

export const HEADING_FAMILIES = ["NeueMetana", "NeueMetanaNext", "ClashDisplay", "Panchang", "Ranade"] as const;

/** The display type a page title is set in. Applied per page as CSS variables on <html>. */
const typeSchema = {
  heading: section(
    "Headings",
    {
      family: select("Family", "NeueMetana", HEADING_FAMILIES),
      scale: slider("Scale", 0.8, 0.5, 1.4, 0.01),
      tracking: slider("Tracking", 0.7, 0, 2, 0.01),
      weight: slider("Weight", 495, 100, 900, 5),
    },
    "Type",
  ),
};

export type TypeSettings = ReturnType<typeof createType>;
const typeStores = new Map<string, TypeSettings>();

function createType(page: string) {
  return createSettings(`${page}:type`, typeSchema);
}

/** Per-page type settings, remembered separately for each page under `<page>:type`. */
export function getTypeSettings(page: string): TypeSettings {
  let store = typeStores.get(page);
  if (!store) {
    store = createType(page);
    typeStores.set(page, store);
  }
  return store;
}

/** The colour grade every page's scene can be put through. See `<SceneGrade>`. */
export const gradeSchema = {
  grade: section(
    "Scene colour grade",
    {
      enabled: toggle("Enabled", true),
      exposure: slider("Exposure (stops)", 0, -3, 3),
      brightness: slider("Brightness", 1, 0.25, 2),
      contrast: slider("Contrast", 1, 0.25, 2),
      saturation: slider("Saturation", 1, 0, 3),
      vibrance: slider("Vibrance", 0, -1, 1),
      hue: slider("Hue rotation", 0, -180, 180, 1),
      sepia: slider("Sepia", 0, 0, 1),
    },
    "Grade",
  ),
  tone: section(
    "Tonal response",
    {
      lift: slider("Lift / black point", 0, -0.25, 0.25, 0.005),
      gamma: slider("Gamma", 1, 0.25, 3),
      gain: slider("Gain / white point", 1, 0.25, 3),
      fade: slider("Fade / matte", 0, 0, 1),
    },
    "Grade",
  ),
  channels: section(
    "Channel balance",
    {
      red: slider("Red gain", 1, 0.25, 2),
      green: slider("Green gain", 1, 0.25, 2),
      blue: slider("Blue gain", 1, 0.25, 2),
      temperature: slider("Temperature", 0, -1, 1),
      tint: slider("Green / magenta tint", 0, -1, 1),
    },
    "Grade",
  ),
  split: section(
    "Split tone",
    {
      shadow: color("Shadow tint", "#22345c"),
      shadowAmount: slider("Shadow amount", 0, 0, 1),
      highlight: color("Highlight tint", "#ffdcb8"),
      highlightAmount: slider("Highlight amount", 0, 0, 1),
    },
    "Grade",
  ),
  lens: section(
    "Lens and texture",
    {
      vignette: slider("Vignette", 0, 0, 1),
      vignetteSize: slider("Vignette size", 0.58, 0.1, 1),
      vignetteSoftness: slider("Vignette softness", 0.42, 0.05, 1),
      grain: slider("Film grain", 0, 0, 1),
      grainSize: slider("Grain size", 1, 0.5, 4, 0.1),
    },
    "Grade",
  ),
};

/** A page's own grade, remembered separately from every other page's. */
export const createGrade = (page: string) => createSettings(`${page}:grade`, gradeSchema);
export type GradeSettings = ReturnType<typeof createGrade>;

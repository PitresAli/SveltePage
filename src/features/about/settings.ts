import { section, select, slider, toggle } from "@/lib/toolbox/schema";
import { createSettings } from "@/lib/toolbox/settings";
import { createGrade } from "@/lib/toolbox/shared";
import presetFile from "./presets.json";

/**
 * `presets.json` is the sky editor's preset store, kept as he saved it: each
 * preset is a rendered panorama plus the editor's full settings. Only the
 * viewer's share of those settings matters here (the rest drove the cloud
 * raymarcher that rendered the panorama).
 */
type EditorSettings = (typeof presetFile.presets)[number]["settings"];

/** The part of an editor preset the panorama viewer responds to, in the toolbox's shape. */
const fromEditor = (saved: EditorSettings) => ({
  view: { fov: saved.fov, pitch: saved.cameraRotX, yaw: saved.cameraRotY, roll: saved.cameraRotZ },
  rotate: {
    yaw: saved.autoRotateY,
    yawSpeed: saved.autoRotateSpeedY,
    pitch: saved.autoRotateX,
    pitchSpeed: saved.autoRotateSpeedX,
  },
  lens: {
    enabled: saved.enableLensDistortion,
    amount: saved.lensDistortion,
    animate: saved.autoLensDistortion,
    min: saved.autoLensMin,
    max: saved.autoLensMax,
    hold: saved.autoLensHold,
    transition: saved.autoLensTransition,
  },
  liquid: {
    enabled: saved.liquidFilter,
    strength: saved.liquidStrength,
    scale: saved.liquidScale,
    speed: saved.liquidSpeed,
    complexity: saved.liquidComplexity,
  },
  performance: { resolution: saved.dprScale },
});

/** The preset he set live: its panorama is the sky, its settings are the defaults. */
const live = presetFile.presets.find((preset) => preset.id === presetFile.active) ?? presetFile.presets[0];
const saved = fromEditor(live.settings);

/** The panorama at both sizes; weak GPUs get the smaller one. */
export const skyImages = { high: live.images["4k"].url, low: live.images["2k"].url };

const schema = {
  view: section("View", {
    fov: slider("FOV", saved.view.fov, 0.2, 6, 0.01),
    pitch: slider("Pitch", saved.view.pitch, -1.57, 1.57, 0.01),
    yaw: slider("Starting yaw", saved.view.yaw, -6.28, 6.28, 0.01),
    roll: slider("Roll", saved.view.roll, -3.14, 3.14, 0.01),
    drag: slider("Drag sensitivity", 0.005, 0, 0.02, 0.001),
  }),
  rotate: section("Auto-rotate", {
    yaw: toggle("Yaw", saved.rotate.yaw),
    yawSpeed: slider("Yaw speed", saved.rotate.yawSpeed, 0, 1, 0.01),
    pitch: toggle("Pitch", saved.rotate.pitch),
    pitchSpeed: slider("Pitch speed", saved.rotate.pitchSpeed, 0, 1, 0.01),
  }),
  lens: section("Lens", {
    enabled: toggle("Enabled", saved.lens.enabled),
    amount: slider("Amount", saved.lens.amount, -60, 60, 0.5),
    intro: slider("Intro (s)", 2, 0, 10, 0.1),
    animate: toggle("Animate", saved.lens.animate),
    min: slider("Min", saved.lens.min, -60, 60, 0.5),
    max: slider("Max", saved.lens.max, -60, 60, 0.5),
    hold: slider("Hold (s)", saved.lens.hold, 0, 20, 0.1),
    transition: slider("Transition (s)", saved.lens.transition, 0.1, 20, 0.1),
  }),
  // Costs the most on weak GPUs: the first thing to turn off.
  liquid: section("Liquid FX", {
    enabled: toggle("Enabled", saved.liquid.enabled),
    strength: slider("Strength", saved.liquid.strength, 0, 1, 0.005),
    scale: slider("Scale", saved.liquid.scale, 0.5, 60, 0.5),
    speed: slider("Speed", saved.liquid.speed, 0, 3, 0.01),
    complexity: slider("Complexity", saved.liquid.complexity, 0, 3, 0.1),
    octaves: slider("Detail (octaves)", 5, 1, 5, 1),
  }),
  performance: section("Performance", {
    resolution: slider("Resolution", saved.performance.resolution, 0.25, 2, 0.05),
    panorama: select("Panorama", "auto", ["auto", "2k", "4k"]),
  }),
  text: section(
    "Essay text",
    {
      size: slider("Size (rem)", 1.125, 0.8, 2, 0.025, 1.4),
      width: slider("Column width (rem)", 35, 18, 70, 1),
      leading: slider("Line height", 1.6, 1, 2, 0.025),
      weight: slider("Weight", 500, 300, 800, 10),
      darkness: slider("Radial tint", 0.85, 0, 1, 0.01),
      fade: slider("Brightness at the bottom", 0.62, 0, 1),
      shadow: slider("Shadow", 0.32, 0, 1),
      edge: slider("Edge fade (%)", 10, 0, 30, 1, 6),
      offset: slider("Vertical offset (rem)", 0, -6, 6, 0.25),
    },
    "Essay",
  ),
  turn: section(
    "Page turn",
    {
      travel: slider("Travel (rem)", 2.75, 0, 8, 0.25),
      duration: slider("Duration (×)", 1, 0.25, 3, 0.05),
      dots: slider("Dot size (rem)", 0.4, 0.2, 1, 0.05),
    },
    "Essay",
  ),
};

export const aboutSettings = createSettings("about", schema, {
  ...Object.fromEntries(presetFile.presets.map((preset) => [preset.name, fromEditor(preset.settings)])),
  // What the sky editor opened with before a preset was saved (the viewer's share of his cloudConfig.json).
  "Editor defaults": {
    view: { fov: 2.25, pitch: -0.92, yaw: 0.22, roll: 0.01 },
    rotate: { yaw: true, yawSpeed: 0.12, pitch: false, pitchSpeed: 0.04 },
    lens: { enabled: true, amount: 20, animate: false, min: -20, max: 20, hold: 5, transition: 2 },
    liquid: { enabled: true, strength: 0.05, scale: 20, speed: 0.5, complexity: 1 },
    performance: { resolution: 0.5 },
  },
});

export const aboutGrade = createGrade("about");

export const aboutToolbox = [aboutSettings, aboutGrade] as const;

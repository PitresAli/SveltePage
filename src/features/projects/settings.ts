import { section, select, slider, toggle } from "@/lib/toolbox/schema";
import { createSettings } from "@/lib/toolbox/settings";
import { createGrade } from "@/lib/toolbox/shared";

export const DESCRIPTION_FONTS = {
  Inter: "var(--font-body), system-ui, sans-serif",
  Ranade: '"Ranade", sans-serif',
  ClashDisplay: '"ClashDisplay", sans-serif',
  System: "system-ui, -apple-system, sans-serif",
  Monospace: "ui-monospace, SFMono-Regular, Menlo, monospace",
} as const;
export type DescriptionFont = keyof typeof DESCRIPTION_FONTS;
const DESCRIPTION_FONT_NAMES = Object.keys(DESCRIPTION_FONTS) as DescriptionFont[];

type Range = readonly [value: number, min: number, max: number];

/**
 * Where the arc of covers and the title sit for one screen shape. The three
 * shapes keep their own values (and their own slider ranges), exactly as the
 * original panel had them. Ratios are fractions of the frame.
 */
const arrangement = (
  label: string,
  ranges: {
    focusX: Range;
    focusY: Range;
    arcRadius: Range;
    coverGap: Range;
    spotlightGap: Range;
    spotlightScale: Range;
    rotation: number;
    infoWidth: Range;
    infoBottom: Range;
    infoSide: Range;
    titleScale: Range;
    arrows: Range;
  },
) =>
  section(
    label,
    {
      focusX: slider("Focus X", ...ranges.focusX, 0.01),
      focusY: slider("Focus Y", ...ranges.focusY, 0.01),
      arcRadius: slider("Arc radius", ...ranges.arcRadius, 0.01),
      coverGap: slider("Cover gap (°)", ...ranges.coverGap, 0.5),
      spotlightGap: slider("Spotlight gap (°)", ...ranges.spotlightGap, 0.5),
      spotlightScale: slider("Spotlight scale", ...ranges.spotlightScale, 0.01),
      rotation: slider("Rotation offset (°)", ranges.rotation, -180, 180, 1),
      infoWidth: slider("Info width", ...ranges.infoWidth, 0.01),
      infoBottom: slider("Info bottom offset", ...ranges.infoBottom, 0.005),
      infoSide: slider("Info side offset", ...ranges.infoSide, 0.005),
      titleScale: slider("Title scale", ...ranges.titleScale, 0.01),
      arrows: slider("Arrow position", ...ranges.arrows, 0.01),
    },
    "Layout",
  );

export const projectsSettings = createSettings("projects", {
  projection: section("Disc projection", {
    delay: slider("Settle before exposure (ms)", 2100, 0, 5000, 100),
    feather: slider("Edge feather (%)", 29, 5, 50, 1),
    brightness: slider("Light", 0.78, 0, 1),
    spin: toggle("Turn artwork with disc", true),
    duration: slider("Reveal (ms)", 950, 100, 2500, 50),
  }),
  covers: section("Covers", {
    width: slider("Cover width (px)", 400, 300, 800, 10),
    expandedHeight: slider("Expanded height (px)", 620, 400, 1000, 10),
    collapsedHeight: slider("Collapsed height (px)", 150, 50, 300, 5),
    backdrop: slider("Background discs per side", 7, 0, 12, 1),
    backdropOpacity: slider("Background disc opacity", 0.5, 0, 1),
    backdropGrayscale: slider("Background disc grayscale", 0.2, 0, 1),
  }),
  playback: section("Playback", {
    speed: slider("Playback speed (×)", 7.5, 1, 16, 0.1),
    reverseSpeed: slider("Reverse speed (×)", 10, 1, 16, 0.1),
    transition: slider("Transition duration (s)", 1, 0.1, 1, 0.05),
    intro: slider("Intro delay (ms)", 500, 0, 3000, 50, 350),
    startDelay: slider("Delay before opening (ms)", 100, 0, 600, 10),
    loadDistance: slider("Load videos within (covers)", 1, 0, 4, 1),
  }),
  tone: section("Cover colour", {
    brightness: slider("Brightness", 0.97, 0.5, 2),
    contrast: slider("Contrast", 1.64, 0.5, 2),
    saturation: slider("Saturation", 0.92, 0, 2),
    hue: slider("Hue shift (°)", 0, -180, 180, 1),
  }),
  glow: section("Glow", {
    opacity: slider("Opacity", 0.25, 0, 1, 0.05),
    blur: slider("Blur (px)", 0, 0, 100, 5),
    reach: slider("Reach (px)", 60, 0, 260, 5),
  }),
  motion: section("Motion", {
    rotation: slider("Rotation speed", 0.16, 0, 1, 0.02),
    smoothing: slider("Scroll interpolation", 0.3, 0.01, 0.3, 0.01),
    carousel: slider("Carousel motion (s)", 1.1, 0.1, 2, 0.1, 0.7),
    wheel: slider("Wheel sensitivity", 6, 1, 20, 0.5),
    swipe: slider("Swipe distance (px)", 30, 10, 120, 5),
    spin: slider("Spin drag sensitivity", 0.5, 0, 2, 0.05),
    friction: slider("Spin friction", 0.985, 0.9, 0.999, 0.001),
  }),
  fades: section("Edge fades", {
    enabled: toggle("Enabled", true),
    height: slider("Top and bottom height (vh)", 25, 0, 50, 1),
    side: slider("Left edge width (vw)", 12, 0, 30, 1),
    strength: slider("Strength", 0.45, 0, 1),
  }),
  stage: section(
    "Stage & light",
    {
      bgLift: slider("Void lift", 0.025, 0, 0.2, 0.005),
      roomWash: slider("Room wash", 0.38, 0, 1, 0.02),
      washSpread: slider("Wash spread", 1.15, 0.5, 2.2, 0.05),
      titleLight: slider("Title spill light", 0.24, 0, 1, 0.02),
      titleTint: slider("Title colour tint", 0.28, 0, 1, 0.02),
      floorPool: slider("Floor pool", 0.18, 0, 0.8, 0.02),
    },
    "Atmosphere",
  ),
  texture: section(
    "Texture & cursor",
    {
      grain: slider("Film grain", 0.07, 0, 0.35, 0.01),
      grainSize: slider("Grain size", 1.1, 0.5, 3, 0.05),
      cursorLight: slider("Cursor sheen", 0.14, 0, 0.5, 0.01),
      cursorRadius: slider("Sheen radius (px)", 480, 150, 900, 10),
      parallax: slider("Depth parallax (px)", 18, 0, 60, 1),
    },
    "Atmosphere",
  ),
  physics: section(
    "Arc & disc physics",
    {
      arcFalloff: slider("Arc light falloff", 0.45, 0, 1, 0.02),
      arcBlur: slider("Arc depth blur (px)", 1.4, 0, 6, 0.1),
      arcRimLight: slider("Neighbor rim light", 0.28, 0, 1, 0.02),
      discSheen: slider("Disc light sheen", 0.22, 0, 0.8, 0.02),
    },
    "Atmosphere",
  ),
  backdrop: section(
    "Existing backdrops",
    {
      starsEnabled: toggle("Starfield (from Contacts)", false),
      starsOpacity: slider("Star opacity", 0.4, 0, 1, 0.02),
      starsDensity: slider("Star density", 1400, 100, 5000, 100),
      starsSpeed: slider("Star drift speed", 0.12, -1, 1, 0.02),
      skyboxEnabled: toggle("Cloud skybox (from About)", false),
      skyboxOpacity: slider("Cloud opacity", 0.26, 0, 1, 0.02),
      skyboxBlur: slider("Cloud soft blur (px)", 6, 0, 24, 0.5),
      skyboxBrightness: slider("Cloud brightness", 0.36, 0.05, 1.2, 0.02),
    },
    "Atmosphere",
  ),
  title: section(
    "Title and year",
    {
      wipeIn: slider("Wipe in (ms)", 400, 0, 1500, 25),
      wipeDelay: slider("Wipe in delay (ms)", 400, 0, 1500, 25, 225),
      wipeOut: slider("Wipe out (ms)", 350, 0, 1500, 25),
      fade: slider("Title gradient end", 0.75, 0, 1),
      yearOpacity: slider("Year opacity", 0.55, 0, 1),
      yearTracking: slider("Year tracking (em)", 0.15, 0, 0.6),
    },
    "Text",
  ),
  description: section(
    "Description",
    {
      visible: toggle("Show description", true),
      font: select("Font", "Inter", DESCRIPTION_FONT_NAMES),
      size: slider("Size (rem)", 0.95, 0.65, 1.6, 0.02, 0.88),
      weight: slider("Weight", 400, 200, 700, 25),
      opacity: slider("Opacity", 0.78, 0.1, 1, 0.02),
      tracking: slider("Tracking (em)", 0.02, -0.04, 0.25, 0.005),
      lineHeight: slider("Line height", 1.4, 1, 2.2, 0.05),
      gap: slider("Gap below title (px)", 8, 0, 32, 1, 6),
      maxWidth: slider("Max width (ch)", 32, 16, 60, 1, 28),
    },
    "Text",
  ),
  // Title scale and the phone's side offset had no effect in the original (the
  // sliders were never wired up), so they start neutral here to keep its look.
  widescreen: arrangement("Widescreen / ultrawide", {
    focusX: [0.33, 0.2, 0.8],
    focusY: [0.56, 0.3, 0.7],
    arcRadius: [0.38, 0.1, 0.8],
    coverGap: [9, 4, 24],
    spotlightGap: [28, 10, 40],
    spotlightScale: [1.17, 1, 1.6],
    rotation: 0,
    infoWidth: [0.3, 0.2, 0.5],
    infoBottom: [0, -0.3, 0.3],
    infoSide: [0.16, 0.01, 0.16],
    titleScale: [1, 0.7, 1.3],
    arrows: [0.5, 0.1, 0.9],
  }),
  tablet: arrangement("Square / tablet", {
    focusX: [0.5, 0.3, 0.7],
    focusY: [0.46, 0.2, 0.65],
    arcRadius: [0.55, 0.15, 0.55],
    coverGap: [12, 6, 28],
    spotlightGap: [33.5, 12, 40],
    spotlightScale: [1.14, 1, 1.4],
    rotation: 90,
    infoWidth: [0.68, 0.35, 0.85],
    infoBottom: [0, 0, 0.18],
    infoSide: [0.08, 0.01, 0.16],
    titleScale: [1, 0.6, 1.2],
    arrows: [0.25, 0.1, 0.9],
  }),
  phone: arrangement("Mobile / narrow", {
    focusX: [0.5, 0.3, 0.7],
    focusY: [0.465, 0.15, 0.55],
    arcRadius: [0.56, 0.2, 0.65],
    coverGap: [7.5, 6, 32],
    spotlightGap: [26, 12, 44],
    spotlightScale: [1.18, 1, 1.3],
    rotation: 90,
    infoWidth: [1, 0.65, 1],
    infoBottom: [0.02, 0, 0.1],
    infoSide: [0, 0, 0.1],
    titleScale: [1, 0.55, 1.05],
    arrows: [0.25, 0.1, 0.9],
  }),
});

export const projectsGrade = createGrade("projects");

export const projectsToolbox = [projectsSettings, projectsGrade] as const;

/** The generic project page (`/projects/<slug>`): one set of values for every project. */
export const projectSettings = createSettings("project", {
  cover: section("Cover", {
    size: slider("Size (px)", 320, 120, 480, 5, 265),
    radius: slider("Corner radius (px)", 9, 0, 60, 1),
    shadow: slider("Shadow", 0.6, 0, 1),
    hue: toggle("Tint with the project's hue", true),
  }),
  text: section("Text", {
    top: slider("Top padding (vh)", 8, 2, 30, 0.5),
    gap: slider("Gap under the cover (px)", 48, 0, 160, 2, 32),
    width: slider("Column width (px)", 600, 280, 1000, 10),
    title: slider("Title size (rem)", 3.75, 1.5, 7, 0.05, 2.9),
    titleFade: slider("Title gradient end", 0.7, 0, 1),
    yearOpacity: slider("Year opacity", 0.5, 0, 1),
    body: slider("Description size (rem)", 1, 0.7, 1.6),
    leading: slider("Description line height", 1.8, 1, 2.6, 0.05),
    bodyOpacity: slider("Description opacity", 0.75, 0, 1),
  }),
});

export const projectGrade = createGrade("project");

export const projectToolbox = [projectSettings, projectGrade] as const;

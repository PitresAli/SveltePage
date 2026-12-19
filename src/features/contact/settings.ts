import { color, type Control, section, select, slider, toggle } from "@/lib/toolbox/schema";
import { createSettings } from "@/lib/toolbox/settings";
import { gradeSchema } from "@/lib/toolbox/shared";

/**
 * Every visual parameter of the contact page. The defaults are the values Ali
 * saved for desktop, shared across screen sizes.
 *
 * Tabs and sections follow his settings panel (Text, Effects, Grade, Scene).
 * Controls marked "added" did not exist there.
 */

const FONT_FAMILIES = ["NeueMetana", "NeueMetanaNext", "ClashDisplay", "Panchang"] as const;
export type ContactFontFamily = (typeof FONT_FAMILIES)[number];

export const contactSettings = createSettings("contact", {
  // ── Text ──
  text: section(
    "Font and text",
    {
      fontFamily: select("Font family", "NeueMetana", FONT_FAMILIES),
      fontScale: slider("Font scale", 0.4, 0.4, 1.8, 0.01, .59),
      fontWeight: slider("Font weight", 400, 100, 900, 10),
      topOpacity: slider("Top opacity", 0.77, 0, 1, 0.01),
      bottomOpacity: slider("Bottom opacity", 0.82, 0, 1),
      bottomGrey: slider("Bottom grey", 203, 80, 255, 1),
    },
    "Text",
  ),
  layout: section(
    "Text layout",
    {
      alignment: select("Alignment (flat text)", "left", ["left", "center", "right"]),
      lineGap: slider("Line distance (flat text)", 0.75, 0.45, 1.4, 0.01),
      lineStepX: slider("Horizontal line step", 0.09, -0.2, 0.2, 0.005, .045),
      offsetX: slider("X offset (flat text)", 0.265, -0.45, 0.45, 0.005),
      offsetY: slider("Y offset (flat text)", 0.23, -0.45, 0.45, 0.005),
      wrapEnabled: toggle("Map contact lines onto globe", true),
      wrapTiltX: slider("Text tilt X", -48.5, -90, 90, 0.5),
      wrapTiltY: slider("Text tilt Y", -26.5, -90, 90, 0.5),
      wrapLongitude: slider("Longitude", 33, -180, 180, 1),
      wrapLatitude: slider("Latitude", -17, -65, 65, 1),
      wrapArcDegrees: slider("Arc width", 49, 20, 150, 1),
      wrapLineSpacingDegrees: slider("Line spacing", 13.5, 4, 28, 0.5, 15),
      wrapTextScale: slider("Text scale", 1.14, 0.25, 2, 0.01),
      wrapSurfaceOffset: slider("Surface lift", 0.032, 0.002, 0.08, 0.001),
    },
    "Text",
  ),
  fit: section(
    "Keep words in view (added)",
    {
      enabled: toggle("Shrink and slide the picture so no word is cut off", true),
      margin: slider("Edge margin", 0.03, 0, 0.2, 0.005),
      titleGap: slider("Gap under the title", 0.02, 0, 0.2, 0.005),
    },
    "Text",
  ),

  // ── Effects ──
  surface: section("Surface stars", {
    source: select("Night lights", "hybrid", ["hybrid", "stars", "random", "texture"]),
    count: slider("Stars", 24000, 0, 48000, 100),
    size: slider("Size", 2.3, 1, 10, .1, 1.8),
    brightness: slider("Brightness", .55, 0, 3, .05, .4),
    drift: slider("Local drift", .001, 0, .2, .001),
    speed: slider("Speed", .36, 0, 3, .01),
    altitude: slider("Altitude", .003, .001, .15, .001),
    tint: color("Tint", "#b8dcff"),
  }),
  bloom: section(
    "Layer bloom",
    {
      surface: slider("Surface bloom", 0, 0, 12, .05),
      stars: slider("Stars bloom", 0, 0, 12, 0.05),
      planet: slider("Planet bloom", 0, 0, 12, 0.05),
      clouds: slider("Clouds bloom", 0, 0, 12, 0.05),
      atmosphere: slider("Atmosphere bloom", 0, 0, 12, 0.05),
      text: slider("Text bloom", 0, 0, 12, 0.05),
    },
    "Effects",
  ),
  material: section(
    "Vector material",
    {
      color: color("Base colour", "#a0a09b"),
      emissiveIntensity: slider("Emissive glow", 1.51, 0, 2, 0.01),
      roughness: slider("Roughness", 0.87, 0, 1, 0.01),
      metalness: slider("Metalness", 0.94, 0, 1, 0.01),
      bevelDepth: slider("Bevel depth", 0.051, 0.005, 0.08, 0.001),
      bevelSize: slider("Bevel width", 0.001, 0, 0.035, 0.001),
    },
    "Effects",
  ),
  highlight: section(
    "Vector highlight",
    {
      enabled: toggle("Enabled", false),
      intensity: slider("Intensity", 0.18, 0, 1.5, 0.01),
      sharpness: slider("Sharpness", 0.68, 0, 1),
      rim: slider("Rim light", 0.28, 0, 1),
      lightAzimuth: slider("Light azimuth", -32, -180, 180, 1),
      lightElevation: slider("Light elevation", 28, -90, 90, 1),
      color: color("Colour", "#fff4d6"),
    },
    "Effects",
  ),
  shadow: section(
    "Vector shadow",
    {
      enabled: toggle("Enabled", false),
      opacity: slider("Strength", 0.58, 0, 1),
      softness: slider("Softness", 0.45, 0, 1),
      color: color("Colour", "#03083f"),
    },
    "Effects",
  ),
  sun: section(
    "Text sun sweep",
    {
      enabled: toggle("Enabled", true),
      edgeOnly: toggle("Bevel only", false),
      intensity: slider("Intensity", 0.25, 0, 1.5, 0.01),
      angle: slider("Angle", 175, 0, 360, 1),
      position: slider("Position", 99, 0, 100, 1),
      spread: slider("Band width", 41, 1, 48, 1),
      speed: slider("Animation speed", 0.32, 0, 2, 0.01),
      color: color("Colour (added)", "#ffe2c4"),
    },
    "Effects",
  ),
  hover: section(
    "Hover highlight and stretch",
    {
      stretchEnabled: toggle("Stretch on hover", true),
      longitudeOrigin: select("Longitude origin", "left", ["left", "center", "right"]),
      latitudeOrigin: select("Latitude origin", "bottom", ["bottom", "center", "top"]),
      stretchSpeed: slider("Animation speed", 0.08, 0.02, 1, 0.01),
      innerGlowOpacity: slider("Highlight intensity", 0.61, 0, 1, 0.01),
      longitudeScale: slider("Longitude scale", 1.02, 1, 2, 0.01),
      latitudeScale: slider("Latitude scale", 1, 1, 2, 0.01),
      pulse: slider("Pulse depth (added)", 0.06, 0, 0.5),
      pulseSpeed: slider("Pulse speed (added)", 2.4, 0, 12, 0.1),
    },
    "Effects",
  ),
  shimmer: section(
    "Hover shimmer",
    {
      enabled: toggle("Enabled", true),
      duration: slider("Sweep duration", 250, 150, 2500, 50),
      brightness: slider("Sweep brightness", 1.05, 0.5, 2, 0.05),
      width: slider("Band width", 0.26, 0.05, 0.45, 0.01),
      colorMix: slider("Gradient color", 0.72, 0, 1, 0.01),
      colorA: color("Gradient: foot (added)", "#4ddbff"),
      colorB: color("Gradient: lower (added)", "#ab57ff"),
      colorC: color("Gradient: upper (added)", "#ff66b8"),
      colorD: color("Gradient: head (added)", "#ffe08c"),
    },
    "Effects",
  ),

  // ── Scene ──
  planet: section("Earth globe", {
    enabled: toggle("Enabled", true),
    textureQuality: select("Texture data", "auto", ["auto", "low", "balanced", "high"]),
    timeMode: select("Time mode", "manual", ["realtime", "manual"]),
    size: slider("Size", 200, 10, 600, 1),
    cameraZoom: slider("Camera zoom (added)", 1, 0.25, 6, 0.05),
    positionX: slider("X Offset", 30, -100, 100, 1),
    positionY: slider("Y Offset", 40, -100, 100, 1),
    tiltX: slider("Tilt X", 45.5, -90, 90, 0.5),
    tiltZ: slider("Tilt Z", 31, -90, 90, 0.5),
    rotationY: slider("Rotation", 218, 0, 360, 1),
    speedY: slider("Planet speed", 0.4, -5, 5, 0.1),
    orthoBlend: slider("Ortho Blend", 0.86, 0, 1, 0.01),
    opacity: slider("Opacity", 0.74, 0, 1, 0.01),
    revealDelay: slider("Texture reveal delay", 100, 0, 3000, 50),
    fadeDuration: slider("Planet fade duration", 1000, 100, 6000, 50),
    bumpScale: slider("Bump scale", 0.2, 0, 0.2, 0.005),
    sheen: slider("Sheen", 2, 0, 2, 0.01),
    dayNightBlend: slider("Day/Night blend", 0.25, 0, 1, 0.01),
    manualHour: slider("Manual hour", 2.5, 0, 24, 0.1),
    sunIntensity: slider("Sun intensity", 0, 0, 3, 0.01),
    ambientLight: slider("Ambient light", 0.19, 0, 1, 0.01),
    exposure: slider("Exposure (added)", 1, 0.2, 3),
    sunColor: color("Sunlight colour (added)", "#fff5e6"),
    cityColor: color("City lights tint (added)", "#ffffcc"),
  }),
  scale: section("Scale reveal", {
    enabled: toggle("Enabled (the end scale then replaces Size)", true),
    from: slider("Scale start", 0, 0, 600, 1),
    to: slider("Scale end", 200, 10, 600, 1),
    duration: slider("Scale duration", 2000, 100, 6000, 50),
  }),
  textures: section("Day and night textures", {
    brightness: slider("Day Brightness", 0, 0, 5, 0.01),
    contrast: slider("Day Contrast", 0, 0, 5, 0.01),
    dayVibrancy: slider("Day Vibrancy", 0, 0, 5, 0.01),
    nightHue: slider("Night hue", 25, -180, 180, 1),
    nightEmissive: slider("Night Emissive", 0.2, 0, 5, 0.01),
    nightContrast: slider("Night Contrast", 1.12, 0, 5, 0.01),
    nightVibrancy: slider("Night Vibrancy", 0, 0, 5, 0.01),
  }),
  clouds: section("Clouds", {
    hue: slider("Cloud hue", -21, -180, 180, 1),
    vibrancy: slider("Cloud vibrancy", 0.54, 0, 3, 0.01),
    saturation: slider("Cloud saturation", 0.08, 0, 3, 0.01),
    opacity: slider("Cloud opacity", 0.88, 0, 1, 0.01),
    rotation: slider("Cloud rotation", 93, 0, 360, 1),
    speed: slider("Cloud speed", 0.41, -2, 2, 0.01),
    size: slider("Cloud size", 1.001, 0.9, 1.2, 0.001),
    twilightColor: color("Twilight colour (added)", "#ff9959"),
    nightColor: color("Night-side colour (added)", "#0f1424"),
  }),
  atmosphere: section("Atmosphere", {
    size: slider("Atmo size", 0.02, 0, 4, 0.01),
    falloff: slider("Atmo falloff", 0.4, 0.1, 20, 0.1),
    intensity: slider("Atmo intensity", 1.42, 0, 10, 0.01),
    color: color("Atmo colour", "#727e80"),
  }),
  liquid: section("About liquid distortion", {
    enabled: toggle("Enable texture warp", true),
    amount: slider("Strength", 0.035, 0, 0.5, 0.005),
    frequency: slider("About field scale", 16, 0.5, 60, 0.5),
    speed: slider("Motion speed", 0.38, 0, 3, 0.01),
    complexity: slider("Field complexity", 1.9, 1, 3, 0.1),
    day: slider("Day texture influence", 0, 0, 1, 0.01),
    night: slider("Night texture influence", 0.26, 0, 1, 0.01),
    cloud: slider("Cloud texture influence", 1, 0, 1),
  }),
  stars: section("Realistic stars", {
    enabled: toggle("Enabled", true),
    hue: slider("Hue", -27, -180, 180, 1),
    saturation: slider("Saturation", 0.37, 0, 3, 0.01),
    speedX: slider("Speed X", 0.04, -2, 2, 0.01),
    density: slider("Density", 2000, 0, 10000, 100),
    twinkleSpeed: slider("Twinkle speed", 0.14, 0, 2, 0.01),
    twinkleIntensity: slider("Twinkle intensity", 0.41, 0, 1, 0.01),
    minBrightness: slider("Min brightness", 0.83, 0, 1, 0.01),
    maxBrightness: slider("Max brightness", 1, 0, 1),
    colorVariation: slider("Color var", 0.14, 0, 1, 0.01),
    size: slider("Star size (added)", 1, 0.3, 3),
    skyCentre: color("Sky centre (added)", "#060609"),
    skyEdge: color("Sky edge (added)", "#000000"),
  }),
  page: section("Page (added)", {
    fade: slider("Scene fade-in (ms)", 900, 0, 4000, 50),
    backdropTop: color("Backdrop top (seen without stars)", "#000000"),
    backdropBottom: color("Backdrop bottom", "#1f0213"),
    backdropStart: slider("Backdrop gradient start (%)", 34, 0, 100, 1),
  }),
});

export type ContactValues = ReturnType<typeof contactSettings.get>;

/** Apply the same grade on all devices. */
const tuned = <C extends Control>(control: C, value: C["value"]): C => ({ ...control, value, mobile: value });

const { grade, tone, channels, split, lens } = gradeSchema;

/**
 * The warm globe grade.
 */
export const contactGrade = createSettings("contact:grade", {
  grade: {
    ...grade,
    controls: {
      ...grade.controls,
      exposure: tuned(grade.controls.exposure, -0.08),
      brightness: tuned(grade.controls.brightness, 1.1),
      contrast: tuned(grade.controls.contrast, 1.1),
      saturation: tuned(grade.controls.saturation, 1.94),
      vibrance: tuned(grade.controls.vibrance, 0.58),
      hue: tuned(grade.controls.hue, -173),
      sepia: tuned(grade.controls.sepia, 0.41),
    },
  },
  tone: {
    ...tone,
    controls: {
      lift: tuned(tone.controls.lift, -0.08),
      gamma: tuned(tone.controls.gamma, 1.19),
      gain: tuned(tone.controls.gain, 0.97),
      fade: tuned(tone.controls.fade, 0.33),
    },
  },
  channels: {
    ...channels,
    controls: {
      ...channels.controls,
      temperature: tuned(channels.controls.temperature, -0.15),
      tint: tuned(channels.controls.tint, -0.01),
    },
  },
  split: {
    ...split,
    controls: {
      shadow: tuned(split.controls.shadow, "#000e00"),
      shadowAmount: tuned(split.controls.shadowAmount, 0.07),
      highlight: tuned(split.controls.highlight, "#ffbd13"),
      highlightAmount: tuned(split.controls.highlightAmount, 0.01),
    },
  },
  lens: {
    ...lens,
    controls: {
      ...lens.controls,
      vignette: tuned(lens.controls.vignette, 0.59),
      grainSize: tuned(lens.controls.grainSize, 1.3),
    },
  },
});

export const contactToolbox = [contactSettings, contactGrade] as const;

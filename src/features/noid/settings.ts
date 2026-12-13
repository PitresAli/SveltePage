import { noidContent } from "@/lib/content";
import { color, section, select, slider, toggle } from "@/lib/toolbox/schema";
import { createSettings } from "@/lib/toolbox/settings";
import { createGrade } from "@/lib/toolbox/shared";

/** The faces the page can be set in, and the CSS that asks for each. Italiana is loaded by the route. */
export const FONT_STACKS = {
  Italiana: "var(--font-italiana)",
  Inter: "var(--font-noid-inter)",
  Ranade: '"Ranade"',
  NeueMetanaNext: '"NeueMetanaNext"',
} as const;

type Cell = (typeof noidContent.steps)[number]["cell"];

/** How one step's image sits inside its glass cell. The defaults are what the content editor saved with the step. */
const cellSection = (label: string, cell: Cell) =>
  section(
    label,
    {
      scale: slider("Scale", cell.scale, 0.2, 4),
      offsetX: slider("Pan X", cell.offsetX, -1.5, 1.5),
      offsetY: slider("Pan Y", cell.offsetY, -1.5, 1.5),
      rotation: slider("Rotation (°)", cell.rotation, -180, 180, 1),
      brightness: slider("Brightness", cell.brightness, 0, 2.5, 0.02),
      contrast: slider("Contrast", cell.contrast, 0, 2.5, 0.02),
      vibrance: slider("Vibrance", cell.vibrance, -1, 1, 0.02),
      saturation: slider("Saturation", cell.saturation, 0, 2.5, 0.02),
    },
    "Cells",
  );

/** One section per process step, named `cell0`, `cell1`, … */
const cellSections: Record<`cell${number}`, ReturnType<typeof cellSection>> = Object.fromEntries(
  noidContent.steps.map((step, index) => [`cell${index}`, cellSection(`Cell ${index + 1}: ${step.title}`, step.cell)]),
);

/**
 * Every visual parameter of the NOID page except the per-step cells. The
 * defaults are the values the original site shipped in `noidSettings.json`:
 * the first is desktop, the last (where given) is what phones and tablets get.
 */
export const noidSchema = {
  page: section(
    "Page colour and type",
    {
      background: color("Background", "#ffffff"),
      textColor: color("Text", "#111111"),
      mutedColor: color("Muted text", "#555555"),
      displayFont: select("Display font", "Italiana", ["Italiana", "Inter", "NeueMetanaNext"]),
      bodyFont: select("Body font", "Inter", ["Inter", "Ranade", "NeueMetanaNext"]),
      headerOpacity: slider("Header opacity", 1, 0, 1),
      headerFade: slider("Header fade (px)", 96, 0, 180, 1),
      logoHeight: slider("Logo height (px)", 42, 20, 80, 1, 32),
      taglineSize: slider("Tagline size (rem)", 5.115, 1.5, 9, 0.05, 2.5),
      taglineWeight: slider("Tagline weight", 460, 100, 900, 10),
      taglineStroke: slider("Tagline stroke (px)", 0.25, 0, 1.5, 0.05),
      insightSize: slider("Insight size (rem)", 1.5, 0.8, 3, 0.05, 1.1),
      insightIndent: slider("Insight first-line indent (rem)", 3, 0, 8, 0.25, 0),
    },
    "Page",
  ),
  layout: section(
    "Layout and timing",
    {
      introMaxWidth: slider("Intro width (px)", 800, 320, 1400, 10),
      heroOverlap: slider("Hero overlap (px)", -180, -400, 200, 5, 20),
      heroMaxWidth: slider("Hero max width (px)", 2000, 600, 2600, 20),
      heroFadeMs: slider("Hero fade (ms)", 150, 0, 1500, 10),
      heroCycle: toggle("New hero after reading to the end", true),
      insightMaxWidth: slider("Insight width (px)", 900, 320, 1500, 10),
      insightGap: slider("Gap before navigator (px)", 280, 0, 600, 10, 250),
      closingGap: slider("Gap after navigator (px)", 280, 0, 600, 10, 250),
      gapFadeStart: slider("Gradient fade start (%)", 75, 40, 95, 1),
      gapFadeBleed: slider("Gradient bottom bleed (px)", 80, 0, 300, 10, 60),
    },
    "Page",
  ),
  film: section(
    "Film",
    {
      openOnArrival: toggle("Open with the film", true),
      fadeMs: slider("Open and close fade (ms)", 400, 0, 1500, 10),
      controlsHideMs: slider("Hide controls after (ms)", 2500, 500, 8000, 100),
      dismissDistance: slider("Scroll to dismiss (px)", 50, 10, 400, 10),
      pillWidth: slider("Header film pill width (px)", 152, 60, 220, 2, 100),
    },
    "Page",
  ),
  scroll: section(
    "Scroll and springs",
    {
      scrollMultiplier: slider("Scroll length", 0.9, 0.5, 4, 0.05, 0.65),
      springStiffness: slider("Focus stiffness", 0.28, 0.02, 0.9, 0.01, 0.4),
      springDamping: slider("Focus damping", 1, 0.2, 1.8, 0.02),
      hoverStiffness: slider("Hover stiffness", 0.15, 0.02, 0.9),
      decay: slider("Neighbor falloff", 0.55, 0.1, 0.95),
      focusLine: slider("Focused cell position (screen height)", 0.58, 0.2, 0.8, 0.01, 0.4),
      snap: toggle("Settle on a step after a touch scroll", false),
    },
    "Navigator",
  ),
  geometry: section(
    "Cell geometry",
    {
      slant: slider("Diagonal slant (px)", 960, 200, 2400, 20, 1120),
      minHeight: slider("Minimum cell height (px)", 50, 20, 600, 5, 125),
      maxHeight: slider("Focused cell height (px)", 740, 200, 2000, 10, 1500),
      expand: slider("Open scale", 2, 1, 3, 0.05),
      expandMs: slider("Open duration (ms)", 440, 100, 1200, 10),
      collapseMs: slider("Close duration (ms)", 380, 100, 1200, 10),
    },
    "Navigator",
  ),
  info: section(
    "Borders and information",
    {
      tintStrength: slider("Neighbor whitening", 1.55, 0, 2.2, 0.05),
      borderOpacity: slider("Border opacity", 0.15, 0, 1),
      activeBorderOpacity: slider("Active border opacity", 0.6, 0, 1),
      borderWidth: slider("Border width (px)", 3, 0, 8, 0.5),
      borderColor: color("Border colour", "#ffffff"),
      panelWidth: slider("Info panel width (%)", 66, 25, 90, 1),
      panelOpacity: slider("White panel opacity", 0.96, 0, 1),
      panelFadeStart: slider("Fade begins (%)", 20, 0, 70, 1),
      panelFadeEnd: slider("Fade ends (%)", 76, 30, 100, 1),
      panelTitleSize: slider("Info title size (rem)", 3, 1.5, 6, 0.05),
      panelDescriptionSize: slider("Info description (rem)", 1.2, 0.7, 2, 0.05),
      panelTitleColor: color("Info title colour", "#111111"),
      panelTextColor: color("Info description colour", "#444444"),
      panelFadeMs: slider("Info fade (ms)", 400, 0, 1200, 20),
      panelAppearanceOffset: slider("Info appearance offset (px)", 0, -300, 600, 10),
      mobilePanelHeight: slider("Info panel height on phones (px)", 180, 100, 360, 5),
    },
    "Navigator",
  ),
  rendering: section(
    "Rendering",
    {
      renderer: select("Cells drawn as", "glass", ["glass", "flat"]),
      pixelBudget: slider("Canvas pixel budget", 2_000_000, 300_000, 4_000_000, 50_000, 1_000_000),
    },
    "Navigator",
  ),
  refraction: section(
    "Refraction and dispersion",
    {
      quality: select("Quality", "low", ["auto", "low", "medium", "high"]),
      refThickness: slider("Thickness", 155, 0, 350, 1),
      refFactor: slider("Refraction factor", 1.27, 1, 3),
      baseDispersion: slider("Base dispersion", 0, 0, 20, 0.1),
      hoverDispersion: slider("Hover dispersion", 4.48, 0, 30, 0.1),
      blurRadius: slider("Blur radius", 2.8, 0, 60, 0.5),
      dispersionR: slider("Red dispersion", -0.1, -0.3, 0.3, 0.005),
      dispersionG: slider("Green dispersion", -0.1, -0.3, 0.3, 0.005),
      dispersionB: slider("Blue dispersion", -0.1, -0.3, 0.3, 0.005),
    },
    "Glass",
  ),
  lighting: section(
    "Reflection and lighting",
    {
      fresnelRange: slider("Fresnel range", 71, 0, 120, 1),
      fresnelHardness: slider("Fresnel hardness", 0.76, 0, 1),
      fresnelFactor: slider("Fresnel factor", 0.6, 0, 2),
      glareAngle: slider("Glare angle", -0.79, -3.14, 3.14),
      glareFactor: slider("Glare factor", 2, 0, 4),
      glareConvergence: slider("Glare convergence", 0.52, 0, 1),
      glareRange: slider("Glare range", 74, 0, 120, 1),
      glareHardness: slider("Glare hardness", 0.07, 0, 1),
      shineStrength: slider("Shine", 0.2, 0, 1),
      lightingIntensity: slider("Lighting", 0, 0, 2),
      highlightBias: slider("Highlight bias", 1, 0, 2),
    },
    "Glass",
  ),
  // The original's three red/green/blue sliders, as the one colour they describe.
  tint: section("Tint", { color: color("Whitening colour", "#ffffff") }, "Glass"),
  lightbox: section(
    "Gallery layout",
    {
      background: color("Background", "#050505"),
      stageBackground: color("Stage background", "#000000"),
      panelWidth: slider("Text panel width (%)", 33, 20, 55, 1),
      stagePadding: slider("Stage padding (vw)", 4, 1, 12, 0.25),
      titleSize: slider("Title size (rem)", 5, 2, 8, 0.1, 4),
      bodySize: slider("Body size (rem)", 0.95, 0.7, 1.6, 0.05),
      mobileStageHeight: slider("Mobile image height (vh)", 50, 30, 75, 1),
    },
    "Lightbox",
  ),
  lightboxTransition: section(
    "Transition",
    {
      fadeInMs: slider("Fade in (ms)", 280, 0, 1000, 10),
      fadeOutMs: slider("Fade out (ms)", 220, 0, 1000, 10),
    },
    "Lightbox",
  ),
};

// `Object.assign` rather than a spread: a spread would drop the cells' `cell${number}` keys from the type.
export const noidSettings = createSettings("noid", Object.assign(noidSchema, cellSections));

export type NoidValues = ReturnType<typeof noidSettings.get>;

export const noidGrade = createGrade("noid");

export const noidToolbox = [noidSettings, noidGrade] as const;

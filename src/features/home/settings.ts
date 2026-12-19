import { section, slider, toggle } from "@/lib/toolbox/schema";
import { createSettings } from "@/lib/toolbox/settings";
import { createGrade } from "@/lib/toolbox/shared";

export const homeSettings = createSettings("home", {
  eclipse: section("Eclipse", {
    size: slider("Size (px)", 400, 160, 720, 5, 300),
    glow: slider("Pointer glow", 0.025, 0, 0.3, 0.005),
    glowRadius: slider("Glow radius (px)", 450, 80, 900, 10),
    cycle: toggle("New eclipse on each return", true),
  }),
  corners: section("Corner highlights", {
    opacity: slider("Opacity", 0.5, 0, 1),
    scale: slider("Scale", 0.8, 0.4, 1.4),
    glow: slider("Glow size", 1, 0.2, 3),
    fade: slider("Fade (ms)", 700, 0, 2000, 50),
  }),
  labels: section("Labels", {
    curved: toggle("Curve around the eclipse", false),
    size: slider("Size", 1, 0.4, 1.6),
    gap: slider("Distance from eclipse (rem)", 2, 0, 6, 0.25, 1),
    fade: slider("Fade (ms)", 500, 0, 2000, 50),
  }),
});

export const homeGrade = createGrade("home");

export const homeToolbox = [homeSettings, homeGrade] as const;

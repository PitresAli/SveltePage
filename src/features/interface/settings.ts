import { interfaceContent } from "@/lib/content";
import { color, section, slider } from "@/lib/toolbox/schema";
import { createSettings } from "@/lib/toolbox/settings";
import { createGrade } from "@/lib/toolbox/shared";

// The defaults are whatever the content editor saved for this page.
const { titleSize, titleWeight, titleColor } = interfaceContent;

export const interfaceSettings = createSettings("interface", {
  title: section("Title", {
    size: slider("Size (vw)", titleSize, 2.5, 5.2, 0.1),
    weight: slider("Weight", titleWeight, 200, 800, 5),
    color: color("Color", titleColor.toLowerCase()),
    tracking: slider("Tracking (em)", -0.065, -0.12, 0.1, 0.005, -0.055),
    mono: slider("Monospace", 0, 0, 1, 0.05),
  }),
  motion: section("Image studies", {
    drift: slider("Float distance (svh)", 8, 0, 20, .5),
    feather: slider("Solid centre (%)", 42, 0, 98, 1),
    interval: slider("Breathing room (svh)", 6, 0, 28, 1),
  }),
  page: section("Page", {
    background: color("Background", "#f5f5f2"),
    cover: slider("Cover height (svh)", 64, 40, 100, 1, 55),
    width: slider("Gallery width (px)", 1440, 600, 2400, 20),
    // The shared star is pale, made for dark pages; at 0 (as he had it) it all but vanishes on this one.
    star: slider("Back star darkness", 0.3, 0, 1),
  }),
});

export const interfaceGrade = createGrade("interface");

export const interfaceToolbox = [interfaceSettings, interfaceGrade] as const;

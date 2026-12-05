import { type Shape, ShapePath } from "three";
import type { ContactFontFamily } from "./settings";

/**
 * Glyph outlines for the 3D contact words.
 *
 * The original parsed the font files in the browser with opentype.js. Here the
 * same outlines, advances and kerning are baked ahead of time into a small
 * `<font>.outline.json` beside each font (see tools/agents/contact/bake-outlines.mjs),
 * so no font parser ships to the visitor. Coordinates are font units, y up.
 */
export type OutlineFont = {
  unitsPerEm: number;
  /** character → [advance width, path as "M x y L x y Q … C … Z"] */
  glyphs: Record<string, [number, string]>;
  /** two characters → adjustment to the first one's advance */
  kerning: Record<string, number>;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

function isOutlineFont(value: unknown): value is OutlineFont {
  return isRecord(value) && typeof value.unitsPerEm === "number" && isRecord(value.glyphs) && isRecord(value.kerning);
}

/** The font file his page chose for a family and weight, as its baked outline. */
export function outlineFontUrl(family: ContactFontFamily, weight: number) {
  const suffix =
    weight >= 650
      ? "Bold"
      : weight >= 550
        ? "Semibold"
        : weight >= 450
          ? "Medium"
          : weight >= 350
            ? "Regular"
            : weight >= 250
              ? "Light"
              : "Extralight";
  if (family === "NeueMetanaNext") return "/fonts/NeueMetanaNext/NeueMetanaNext-SemiBold.outline.json";
  if (family === "ClashDisplay") return `/fonts/ClashDisplay/fonts/ClashDisplay-${suffix}.outline.json`;
  if (family === "Panchang") return `/fonts/Panchang/fonts/Panchang-${suffix}.outline.json`;
  return weight >= 600 ? "/fonts/NeueMetana/NeueMetana-Bold.outline.json" : "/fonts/NeueMetana/NeueMetana-Regular.outline.json";
}

const cache = new Map<string, Promise<OutlineFont>>();

export function loadOutlineFont(url: string) {
  let font = cache.get(url);
  if (!font) {
    font = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`Could not load contact font: ${url}`);
      const data: unknown = await response.json();
      if (!isOutlineFont(data)) throw new Error(`Not a font outline: ${url}`);
      return data;
    });
    // A failed download is retried the next time the text is built.
    font.catch(() => cache.delete(url));
    cache.set(url, font);
  }
  return font;
}

/**
 * `text` set on one line at a size of one em, as shapes ready to extrude:
 * the same path opentype.js's `font.getPath(text, 0, 0, 1)` produced, y up.
 */
export function textShapes(font: OutlineFont, text: string): Shape[] {
  const path = new ShapePath();
  const scale = 1 / font.unitsPerEm;
  const characters = Array.from(text);
  let pen = 0;

  characters.forEach((character, index) => {
    const glyph = font.glyphs[character];
    if (!glyph) {
      pen += font.unitsPerEm * 0.5;
      return;
    }
    const [advance, outline] = glyph;
    const x = (value: number) => (pen + value) * scale;
    for (const [, type, numbers] of outline.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
      const n = numbers ? numbers.split(" ").map(Number) : [];
      if (type === "M") path.moveTo(x(n[0]), n[1] * scale);
      else if (type === "L") path.lineTo(x(n[0]), n[1] * scale);
      else if (type === "Q") path.quadraticCurveTo(x(n[0]), n[1] * scale, x(n[2]), n[3] * scale);
      else if (type === "C") path.bezierCurveTo(x(n[0]), n[1] * scale, x(n[2]), n[3] * scale, x(n[4]), n[5] * scale);
      else path.currentPath?.closePath();
    }
    pen += advance + (font.kerning[character + (characters[index + 1] ?? "")] ?? 0);
  });

  return path.toShapes();
}

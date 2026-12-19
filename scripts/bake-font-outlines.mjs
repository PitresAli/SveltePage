// Bake glyph outlines for the contact page's 3D text.
//
// The contact page extrudes its words from font outlines. Rather than ship a font parser to the
// browser, this writes each font's outlines, advances and kerning (font units, y up) to a small
// JSON next to it: <font>.outline.json. Run it again after adding or replacing a font:
//
//   pnpm bake-fonts
import { readFileSync, writeFileSync } from "node:fs";
import opentype from "opentype.js";

const fonts = new URL("../public/fonts", import.meta.url).pathname;

const weights = ["Extralight", "Light", "Regular", "Medium", "Semibold", "Bold"];
const files = [
  "NeueMetana/NeueMetana-Regular.otf",
  "NeueMetana/NeueMetana-Bold.otf",
  "NeueMetanaNext/NeueMetanaNext-SemiBold.otf",
  ...weights.map((weight) => `ClashDisplay/fonts/ClashDisplay-${weight}.ttf`),
  ...weights.map((weight) => `Panchang/fonts/Panchang-${weight}.ttf`),
];

// Basic Latin to Latin Extended-A, plus the punctuation a contact label might use.
const characters = [];
for (let code = 0x20; code <= 0x17f; code++) if (code < 0x7f || code > 0xa0) characters.push(String.fromCodePoint(code));
characters.push(..."–—‘’“”…€•");

const round = (value) => Math.round(value * 100) / 100;

for (const file of files) {
  const buffer = readFileSync(`${fonts}/${file}`);
  const font = opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  const upm = font.unitsPerEm;
  const present = characters.filter((character) => font.charToGlyphIndex(character) > 0);
  const glyphs = {};
  const advance = {};
  for (const character of present) {
    const glyph = font.charToGlyph(character);
    const path = glyph.path.commands
      .map((c) => {
        if (c.type === "M" || c.type === "L") return `${c.type}${round(c.x)} ${round(c.y)}`;
        if (c.type === "Q") return `Q${round(c.x1)} ${round(c.y1)} ${round(c.x)} ${round(c.y)}`;
        if (c.type === "C") return `C${round(c.x1)} ${round(c.y1)} ${round(c.x2)} ${round(c.y2)} ${round(c.x)} ${round(c.y)}`;
        return "Z";
      })
      .join("");
    advance[character] = font.getAdvanceWidth(character, upm);
    glyphs[character] = [round(advance[character]), path];
  }
  // Kerning as opentype.js applies it when laying out a string: whatever a pair adds to the two advances.
  const kerning = {};
  let ligatures = 0;
  for (const left of present) {
    for (const right of present) {
      if (font.stringToGlyphs(left + right).length !== 2) {
        ligatures++;
        continue;
      }
      const value = round(font.getAdvanceWidth(left + right, upm) - advance[left] - advance[right]);
      if (value !== 0) kerning[left + right] = value;
    }
  }
  const out = `${fonts}/${file.replace(/\.(otf|ttf)$/, ".outline.json")}`;
  const json = JSON.stringify({ unitsPerEm: upm, glyphs, kerning });
  writeFileSync(out, json);
  console.log(file, `${present.length} glyphs, ${Object.keys(kerning).length} kerning pairs, ${ligatures} ligature pairs skipped, ${(json.length / 1024).toFixed(0)} KB`);
}

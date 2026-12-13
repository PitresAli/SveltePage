import {
  argoChallengeItems,
  argoDesignItems,
  argoLogItems,
  argoNavigationContent,
  gallerySources,
  type ChallengeType,
} from "@/lib/content";
import { renderMarkdownBlock } from "@/lib/markdown";

/**
 * The ARGO entries as the pages show them: the editor's JSON plus the class
 * colours, a display date and the Markdown body rendered to HTML.
 */

type ChallengeClass = {
  label: string;
  /** Glass tint over the cell's image: r, g, b in 0..255 and how strongly it applies. */
  tint: readonly [number, number, number, number];
  /** Rim and readout colour: r, g, b in 0..255. */
  accent: readonly [number, number, number];
};

export const challengeClasses: Record<ChallengeType, ChallengeClass> = {
  electronics: { label: "ELECTRONICS", tint: [45, 120, 255, 0.6], accent: [120, 165, 255] },
  sealing: { label: "SEALING", tint: [35, 175, 155, 0.6], accent: [90, 215, 195] },
  construction: { label: "CONSTRUCTION", tint: [185, 155, 95, 0.58], accent: [215, 190, 130] },
  propeller: { label: "PROPELLER", tint: [255, 125, 55, 0.55], accent: [255, 160, 95] },
  buoyancy: { label: "BUOYANCY", tint: [115, 205, 255, 0.5], accent: [150, 220, 255] },
  software: { label: "SOFTWARE", tint: [155, 115, 255, 0.55], accent: [185, 150, 255] },
};

/** The date at the start of `value` (`2026-04-24…`), read as UTC. */
function parseDate(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** `APR 24 2026` */
const dateLabel = (date: Date) =>
  date
    .toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric", timeZone: "UTC" })
    .toUpperCase()
    .replace(",", "");

/** The renderer draws between 6 and 16 cells; the editor chooses how many. */
export const MAX_CHALLENGES = 16;
const challengeCount = Math.min(argoChallengeItems.length, MAX_CHALLENGES, Math.round(argoNavigationContent.displayCount));

export const argoChallenges = argoChallengeItems.slice(0, challengeCount).map((item) => ({
  id: item.id,
  title: item.title,
  image: item.image,
  theme: challengeClasses[item.classKey],
  bodyHtml: renderMarkdownBlock(item.body.trim()),
}));
export type ArgoChallengeEntry = (typeof argoChallenges)[number];

export const argoDesigns = argoDesignItems.map((item) => {
  const date = parseDate(item.date || item.id);
  return {
    id: item.id,
    title: item.title,
    image: item.image,
    dateLabel: date ? dateLabel(date) : "UNDATED",
    bodyHtml: renderMarkdownBlock(item.body.trim()),
  };
});

const logEntries = argoLogItems.map((item) => {
  const date = parseDate(item.date || item.id);
  return {
    key: item.key,
    images: item.images,
    title: item.title,
    image: item.image,
    date,
    dateLabel: date ? dateLabel(date) : "UNDATED",
    summaryHtml: renderMarkdownBlock(item.body.trim().split(/\n\s*\n/)[0]),
    bodyHtml: renderMarkdownBlock(item.body),
  };
});

const lastUpdated = logEntries.reduce<Date | null>(
  (latest, entry) => (entry.date && (!latest || entry.date > latest) ? entry.date : latest),
  null,
);

export const buildLog = {
  entries: logEntries,
  lastUpdatedLabel: lastUpdated ? dateLabel(lastUpdated) : "never",
};

/** Challenges use the class as their caption. Other entries carry a date. */
export function argoPhoto(entry: ArgoChallengeEntry | (typeof argoDesigns)[number] | (typeof logEntries)[number]) {
  return {
    ...gallerySources(entry.image),
    alt: entry.title,
    title: entry.title,
    subtitle: "theme" in entry ? entry.theme.label : entry.dateLabel,
    bodyHtml: entry.bodyHtml,
  };
}

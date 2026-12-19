/**
 * Everything the pages show, read from the JSON files beside this module.
 * Those files are what the content editor (/admin) writes, so their paths and
 * shapes must not change. Pages import the cleaned-up values from here and
 * never read the JSON directly.
 */
import { mediaOrigin, mirroredMediaPaths, projectAssetPath } from "../media";
import type { LightboxLink, LightboxMusic } from "../lightbox-media";
import aboutData from "./about.json";
import argoChallengesData from "./argo-challenges.json";
import argoDesignsData from "./argo-designs.json";
import argoLogData from "./argo-log.json";
import argoData from "./argo.json";
import contactData from "./contact.json";
import experimentalProjectsData from "./experimental-projects.json";
import galleryData from "./gallery.json";
import homeData from "./home.json";
import interfaceData from "./interface.json";
import noidData from "./noid.json";
import projectsData from "./projects.json";

const inRange = (value: number, fallback: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

const externalMedia = mediaOrigin(process.env.NEXT_PUBLIC_R2_MEDIA_ORIGIN);
const baselineMedia = mediaOrigin(process.env.NEXT_PUBLIC_R2_BASELINE_ORIGIN);
const allowScratch = process.env.NODE_ENV === "development";

/** A file the editor mirrored to the baseline bucket is served from there when one is configured. */
export const publishedMediaPath = (value: string) =>
  baselineMedia && mirroredMediaPaths.has(value) ? baselineMedia + value : value;

/** A content media path made safe and pointed at the right origin, or `fallback`. */
const assetPath = (value: unknown, fallback = "") =>
  publishedMediaPath(projectAssetPath(value, externalMedia, allowScratch)) ||
  (baselineMedia && projectAssetPath(value, baselineMedia, allowScratch)) ||
  fallback;

/** Either a local/R2 media asset path or an external http(s) URL. */
function mediaOrExternalUrl(value: unknown, fallback = "") {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return assetPath(trimmed, fallback);
}

const asText = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const asTimestamp = (value: unknown): string | number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = asText(value);
  return text || undefined;
};

type RawGalleryImage = string | { src?: unknown; thumbnail?: unknown; title?: unknown; caption?: unknown; description?: unknown };
type RawGalleryLink = { url?: unknown; title?: unknown; subtitle?: unknown; thumbnail?: unknown };
type RawGalleryMusic = { title?: unknown; artist?: unknown; url?: unknown; cover?: unknown; start?: unknown; end?: unknown };
export type GalleryExtraImage = { src: string; thumbnail: string; title: string; caption: string; description: string };

/** Only the bundled gallery set has guaranteed image pairs. Leave CMS uploads unchanged. */
export function gallerySources(path: string) {
  const match = path.match(/^\/images\/gallery\/(gallery_(?:[2-9]|1[0-5]))(?:_thumb\.webp|\.png)$/);
  if (!match) return { src: path };
  const base = "/images/gallery/" + match[1];
  return { src: publishedMediaPath(base + ".png"), thumbnail: publishedMediaPath(base + "_thumb.webp") };
}

export const homeContent = {
  corners: homeData.corners.map((corner) => ({ ...corner, src: assetPath(corner.src) })),
};
export type HomeCorner = (typeof homeContent.corners)[number];

export const aboutContent = {
  paragraphs: aboutData.paragraphs.filter((paragraph) => paragraph.text.trim()),
};

const PAGE_KINDS = ["generic", "noid", "argo", "interface"] as const;
export type PageKind = (typeof PAGE_KINDS)[number];
/** Slugs that belong to a hand-built page, and the kind of project allowed to use them. */
const dedicatedRoutes: Partial<Record<string, PageKind>> = { noid: "noid", argo: "argo", interface: "interface" };

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const usedSlugs = new Set<string>();

/** Every project, with a unique slug that never collides with a hand-built page of another kind. */
export const projects = projectsData.items.map((project, index) => {
  const requestedKind = PAGE_KINDS.find((kind) => kind === project.pageKind) ?? "generic";
  const fromTitle = slugify(project.title) || `project-${index + 1}`;
  const requested = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.slug) ? project.slug : fromTitle;
  const reserved = (slug: string) => dedicatedRoutes[slug] !== undefined && dedicatedRoutes[slug] !== requestedKind;
  const base = reserved(requested) ? fromTitle : requested;
  let slug = base;
  for (let suffix = 2; usedSlugs.has(slug) || reserved(slug); suffix++) slug = `${base}-${suffix}`;
  usedSlugs.add(slug);

  return {
    ...project,
    title: project.title || "Untitled project",
    slug,
    images: project.images.map((image) => assetPath(image)).filter(Boolean),
    videoSrc: assetPath(project.videoSrc),
    videoReverseSrc: assetPath(project.videoReverseSrc),
    lastFrameImage: assetPath(project.lastFrameImage),
    order: index,
    // A dedicated kind only counts on its own route; anywhere else the project gets the generic page.
    pageKind: requestedKind !== "generic" && dedicatedRoutes[slug] !== requestedKind ? "generic" : requestedKind,
  };
});
export type Project = (typeof projects)[number];

export const visibleProjects = projects.filter((project) => project.visible);

export const galleryItems = galleryData.items
  .map((item) => {
    const extra = item as typeof item & {
      images?: RawGalleryImage[];
      links?: RawGalleryLink[];
      music?: RawGalleryMusic | null;
    };
    const images: GalleryExtraImage[] = (Array.isArray(extra.images) ? extra.images : [])
      .map((entry) => {
        if (typeof entry === "string") {
          const src = assetPath(entry);
          return src ? { src, thumbnail: src, title: "", caption: "", description: "" } : null;
        }
        const src = assetPath(entry?.src);
        if (!src) return null;
        return {
          src,
          thumbnail: assetPath(entry?.thumbnail, src),
          title: asText(entry?.title),
          caption: asText(entry?.caption),
          description: asText(entry?.description),
        };
      })
      .filter((entry): entry is GalleryExtraImage => entry !== null);

    const links: LightboxLink[] = (Array.isArray(extra.links) ? extra.links : [])
      .map((link) => {
        const url = asText(link?.url);
        if (!url) return null;
        const normalized: LightboxLink = { url };
        const title = asText(link?.title);
        const subtitle = asText(link?.subtitle);
        const thumbnail = mediaOrExternalUrl(link?.thumbnail);
        if (title) normalized.title = title;
        if (subtitle) normalized.subtitle = subtitle;
        if (thumbnail) normalized.thumbnail = thumbnail;
        return normalized;
      })
      .filter((entry): entry is LightboxLink => entry !== null);

    const rawMusic = extra.music && typeof extra.music === "object" ? extra.music : null;
    const musicTitle = asText(rawMusic?.title);
    const musicUrl = asText(rawMusic?.url);
    const music: LightboxMusic | null =
      rawMusic && (musicTitle || musicUrl)
        ? {
            ...(musicTitle ? { title: musicTitle } : {}),
            ...(asText(rawMusic.artist) ? { artist: asText(rawMusic.artist) } : {}),
            ...(musicUrl ? { url: musicUrl } : {}),
            ...(mediaOrExternalUrl(rawMusic.cover) ? { cover: mediaOrExternalUrl(rawMusic.cover) } : {}),
            ...(asTimestamp(rawMusic.start) !== undefined ? { start: asTimestamp(rawMusic.start) } : {}),
            ...(asTimestamp(rawMusic.end) !== undefined ? { end: asTimestamp(rawMusic.end) } : {}),
          }
        : null;

    return {
      ...item,
      src: assetPath(item.src, assetPath(item.fullSrc)),
      fullSrc: assetPath(item.fullSrc, assetPath(item.src)),
      images,
      links,
      music,
    };
  })
  .filter((item) => item.fullSrc);
export type GalleryItem = (typeof galleryItems)[number];

export const noidContent = {
  ...noidData,
  steps: noidData.steps.map((step) => ({
    ...step,
    title: step.title || "Untitled step",
    shortTitle: step.shortTitle || step.title || "Step",
    groups: step.groups.map((group) => ({
      ...group,
      images: group.images.map((src) => assetPath(src)).filter(Boolean),
    })),
    cell: {
      image: assetPath(step.cell.image),
      scale: inRange(step.cell.scale, 1, 0.2, 4),
      offsetX: inRange(step.cell.offsetX, 0, -1.5, 1.5),
      offsetY: inRange(step.cell.offsetY, 0, -1.5, 1.5),
      rotation: inRange(step.cell.rotation, 0, -180, 180),
      brightness: inRange(step.cell.brightness, 1, 0, 2.5),
      contrast: inRange(step.cell.contrast, 1, 0, 2.5),
      vibrance: inRange(step.cell.vibrance, 0, -1, 1),
      saturation: inRange(step.cell.saturation, 1, 0, 2.5),
    },
  })),
};
export type NoidStep = (typeof noidContent.steps)[number];

export const argoNavigationContent = {
  ...argoData,
  title: argoData.title || "ARGO",
  displayCount: inRange(argoData.displayCount, 6, 6, 16),
};

const CHALLENGE_TYPES = ["electronics", "sealing", "construction", "propeller", "buoyancy", "software"] as const;
export type ChallengeType = (typeof CHALLENGE_TYPES)[number];

export const argoChallengeItems = argoChallengesData.items.map((item, index) => ({
  ...item,
  id: item.id || `challenge-${index + 1}`,
  title: item.title || "Untitled challenge",
  image: assetPath(item.image),
  classKey: CHALLENGE_TYPES.find((type) => type === item.classKey) ?? "construction",
}));
export type ArgoChallenge = (typeof argoChallengeItems)[number];

// The CMS permits an empty list until design images are available.
const designRows: { id: string; title: string; date?: string; image: string; body: string }[] = argoDesignsData.items;
export const argoDesignItems = designRows.map((item, index) => ({
  ...item,
  id: item.id || `design-${index + 1}`,
  title: item.title || "Untitled design",
  image: assetPath(item.image),
}));
export type ArgoDesign = (typeof argoDesignItems)[number];

const usedLogKeys = new Set<string>();

/** Build-log entries. `key` is unique even if the editor reused an `id`. */
export const argoLogItems = argoLogData.items.map((item, index) => {
  const id = item.id || `log-${index + 1}`;
  let key = id;
  for (let suffix = 2; usedLogKeys.has(key); suffix++) key = `${id}-${index + 1}-${suffix}`;
  usedLogKeys.add(key);
  const media: { image?: string; images?: string[] } = item as { image?: string; images?: string[] };
  const paths = [media.image ?? "", ...(media.images ?? [])];
  const images = [...new Set(paths.filter(Boolean).map(path => assetPath(path)).filter(Boolean))];
  return { ...item, id, key, title: item.title || "Untitled entry", image: images[0] ?? "", images };
});
export type ArgoLogEntry = (typeof argoLogItems)[number];

/** Section titles by the last segment of their address: `{ challenges: "Challenges", … }`. */
export const argoPageTitles: Record<string, string> = Object.fromEntries(
  argoData.sections.map((section) => [section.href.split("/").pop() ?? "", section.title]),
);

export const interfaceContent = {
  title: interfaceData.title || "better computer interface",
  titleSize: inRange(interfaceData.titleSize, 5.2, 2.5, 5.2),
  titleWeight: inRange(interfaceData.titleWeight, 315, 200, 800),
  titleColor: /^#[0-9a-f]{6}$/i.test(interfaceData.titleColor) ? interfaceData.titleColor : "#111111",
  images: interfaceData.images.map((src) => assetPath(src)).filter(Boolean),

};

export const contactContent = contactData;
export type ContactItem = (typeof contactData.profiles.desktop)[number];

export const experimentalProjectsContent = experimentalProjectsData;

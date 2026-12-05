/**
 * Where page media is served from. Files normally come from this site's own
 * `public/` folder; the content editor can also publish media to an external
 * bucket, whose origin is configured per environment.
 */

/** Files the editor has mirrored to the baseline bucket. */
export const mirroredMediaPaths: ReadonlySet<string> = new Set([
  "/images/projects/projects/noid/hero.webp",
  "/videos/0001-0150-trans-opt.webm",
  "/videos/0001-0150-r-trans-opt.webm",
  "/videos/cover-lastframe.png",
  "/videos/projects/noid/FinalRender.webm",
]);

/** `value` as an origin if it is a bare https origin, otherwise an empty string. */
export function mediaOrigin(value: string | undefined) {
  try {
    const url = new URL(value ?? "");
    const bare = url.pathname === "/" && !url.search && !url.hash && !url.username && !url.password;
    if (url.protocol === "https:" && bare) return url.origin;
  } catch {
    // No external media origin configured.
  }
  return "";
}

/**
 * A content-supplied media path if it is safe to use: a root-relative path on
 * this site, or a URL on the configured media origin. Anything else becomes
 * an empty string. `/_scratch` (editor drafts) is only allowed in development.
 */
export function projectAssetPath(value: unknown, origin: string, allowScratch = false) {
  if (typeof value !== "string") return "";
  if (origin && value.startsWith(`${origin}/`)) return value;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "";
  if (!allowScratch && (value === "/_scratch" || value.startsWith("/_scratch/"))) return "";
  return value;
}

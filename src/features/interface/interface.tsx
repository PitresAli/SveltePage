"use client";

import { Sono } from "next/font/google";
import { useEffect, useState } from "react";
import { Lightbox } from "@/components/lightbox";
import { usePageReady } from "@/components/navigation";
import { PageHeader } from "@/components/page-header";
import { SceneGrade } from "@/components/scene-grade";
import { Toolbox } from "@/components/toolbox";
import { interfaceContent } from "@/lib/content";
import { useSettings } from "@/lib/toolbox/settings";
import { type GridImage, ImageGrid } from "./image-grid";
import { interfaceGrade, interfaceSettings, interfaceToolbox } from "./settings";
import "./interface.css";

// The page's own typeface. Its MONO axis runs from proportional (0) to monospaced (1).
const sono = Sono({ subsets: ["latin"], axes: ["MONO"], variable: "--font-sono", display: "swap" });

const [cover, ...rest] = interfaceContent.images;

/** The gallery's stock images have ready-made 600 px thumbnails beside them. */
const thumbnailOf = (src: string) =>
  /^\/images\/gallery\/gallery_\d+\.png$/.test(src) ? src.replace(".png", "_thumb.webp") : undefined;

const gallery: GridImage[] = rest.map((src, index) => ({
  src,
  thumbnail: thumbnailOf(src),
  alt: `Interface gallery image ${index + 1}`,
}));

/**
 * The Interface project page: a light page (the only one on the site) with a
 * cover image, the project's title, and a grid of images set in glass tiles
 * that open in the lightbox.
 */
export function Interface() {
  const { title, grid, page } = useSettings(interfaceSettings);
  const [open, setOpen] = useState<number | null>(null);
  const [coverSettled, setCoverSettled] = useState(!cover);

  usePageReady(coverSettled);

  // The rest of the site is black behind its pages; this one is light all the way down, overscroll included.
  useEffect(() => {
    const surfaces = [document.documentElement, document.body];
    const before = surfaces.map((surface) => surface.style.background);
    for (const surface of surfaces) surface.style.background = page.background;
    return () => surfaces.forEach((surface, index) => (surface.style.background = before[index]));
  }, [page.background]);

  return (
    <main
      className={`interface ${sono.variable}`}
      style={{
        "--page-background": page.background,
        "--cover-height": `${page.cover}svh`,
        "--gallery-width": `${page.width}px`,
        "--star-darkness": page.star,
        "--title-size": title.size,
        "--title-weight": title.weight,
        "--title-color": title.color,
        "--title-tracking": `${title.tracking}em`,
        "--title-mono": title.mono,
        "--grid-columns": grid.columns,
        "--grid-columns-narrow": grid.columnsNarrow,
      }}
    >
      <Toolbox title="Interface toolbox" settings={interfaceToolbox} />
      <PageHeader href="/projects" />

      <SceneGrade settings={interfaceGrade} className="interface__scene">
        {cover && (
          <section className="interface__cover" aria-label="Interface project cover">
            {/* eslint-disable-next-line @next/next/no-img-element -- a content path that may be on the media origin */}
            <img
              ref={(image) => {
                // A cached image may have finished loading before React attached onLoad.
                if (image?.complete) setCoverSettled(true);
              }}
              src={cover}
              alt="Interface project visual"
              fetchPriority="high"
              onLoad={() => setCoverSettled(true)}
              onError={() => setCoverSettled(true)}
            />
          </section>
        )}

        <section className="interface__statement" aria-label="Project title">
          <h1>{interfaceContent.title}</h1>
        </section>

        <section id="image-grid" className="interface__gallery" aria-label="Interface project images">
          <ImageGrid images={gallery} options={grid} onSelect={setOpen} />
        </section>

        <footer className="interface__footer">
          <span>INTERFACE</span>
          <span>2026</span>
        </footer>
      </SceneGrade>

      {open !== null && (
        <Lightbox
          images={gallery}
          index={open}
          onIndexChange={setOpen}
          onClose={() => setOpen(null)}
          title="Interface"
          displayFont="var(--font-sono), sans-serif"
        />
      )}
    </main>
  );
}

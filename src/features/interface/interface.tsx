"use client";

import { Sono } from "next/font/google";
import { useEffect, useState } from "react";
import { Lightbox } from "@/components/lightbox";
import { ProjectCover } from "@/components/project-cover";
import { PageChrome } from "@/components/page-header";
import { SceneGrade } from "@/components/scene-grade";
import { gallerySources, interfaceContent } from "@/lib/content";
import { useSettings } from "@/lib/toolbox/settings";
import { interfaceGrade, interfaceSettings, interfaceToolbox } from "./settings";
import "./interface.css";

// The page's own typeface. Its MONO axis runs from proportional (0) to monospaced (1).
const sono = Sono({ subsets: ["latin"], axes: ["MONO"], variable: "--font-sono", display: "swap" });

const [cover, ...rest] = interfaceContent.images;

const gallery = rest.map((src, index) => ({
  ...gallerySources(src),
  alt: `Interface gallery image ${index + 1}`,
}));

export function Interface() {
  const { title, motion, page } = useSettings(interfaceSettings);
  const [open, setOpen] = useState<number | null>(null);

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
        "--drift": motion.drift + "svh",
        "--feather": motion.feather + "%",
        "--interval": motion.interval + "svh",
      }}
    >
      <PageChrome toolboxTitle="Interface toolbox" settings={interfaceToolbox} href="/projects" />

      <SceneGrade settings={interfaceGrade} className="interface__scene">
        {cover && (
          <ProjectCover
            className="interface__cover"
            src={cover}
            title={interfaceContent.title}
            displayFont="var(--font-sono), sans-serif"
          />
        )}

        <section className="interface__statement" aria-label="Project title">
          <h1>{interfaceContent.title}</h1>
        </section>

        <section id="image-grid" className="interface__gallery" aria-label="Interface project images">
          {gallery.map(({ src, thumbnail, alt }, i) => (
            <button type="button" className="interface__study" key={src + i} onClick={() => setOpen(i)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- CMS media with separate preview */}
              <img src={thumbnail || src} alt={alt} loading="lazy"
                onError={e => { if (e.currentTarget.getAttribute("src") !== src) e.currentTarget.src = src; }} />
            </button>
          ))}
        </section>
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

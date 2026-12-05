"use client";

import { Italiana } from "next/font/google";
import { useEffect, useState } from "react";
import { usePageReady } from "@/components/navigation";
import { PageHeader } from "@/components/page-header";
import { SceneGrade } from "@/components/scene-grade";
import { Toolbox } from "@/components/toolbox";
import { type Project, visibleProjects } from "@/lib/content";
import { useSettings } from "@/lib/toolbox/settings";
import { remember, SPOTLIGHT_KEY } from "./session";
import { projectGrade, projectSettings, projectToolbox } from "./settings";
import "./project-page.css";

// The face these pages' titles were set in on the original site.
const italiana = Italiana({ weight: "400", subsets: ["latin"], display: "swap" });

/**
 * The page a project gets when it has no hand-built one: its cover (the open
 * disc, in the project's colour), title, year and description. The back star
 * returns to the carousel with this project in the spotlight.
 */
export function ProjectPage({ project }: { project: Project }) {
  const { cover, text } = useSettings(projectSettings);
  const [loaded, setLoaded] = useState(false);
  const image = project.lastFrameImage || project.images[0];

  usePageReady(loaded || !image);

  useEffect(() => {
    const index = visibleProjects.findIndex((candidate) => candidate.slug === project.slug);
    if (index >= 0) remember(SPOTLIGHT_KEY, String(index));
  }, [project.slug]);

  return (
    <main
      className="project-page"
      style={{
        "--cover-size": `${cover.size}px`,
        "--cover-radius": `${cover.radius}px`,
        "--cover-shadow": cover.shadow,
        "--top": `${text.top}vh`,
        "--gap": `${text.gap}px`,
        "--column": `${text.width}px`,
        "--title-size": `${text.title}rem`,
        "--title-fade": text.titleFade,
        "--year-opacity": text.yearOpacity,
        "--body-size": `${text.body}rem`,
        "--body-leading": text.leading,
        "--body-opacity": text.bodyOpacity,
      }}
    >
      <Toolbox title="Project toolbox" settings={projectToolbox} />
      <PageHeader href="/projects" />
      <SceneGrade settings={projectGrade} className="project-page__scene">
        {image && (
          <div className="project-page__cover">
            {/* eslint-disable-next-line @next/next/no-img-element -- a small still that may live on the media bucket */}
            <img
              ref={(element) => {
                // A cached image may have finished loading before React attached onLoad.
                if (element?.complete) setLoaded(true);
              }}
              src={image}
              alt={`${project.title} cover`}
              draggable={false}
              style={{ filter: cover.hue && project.hueRotate ? `hue-rotate(${project.hueRotate}deg)` : undefined }}
              onLoad={() => setLoaded(true)}
              onError={() => setLoaded(true)}
            />
          </div>
        )}
        <div className="project-page__info">
          <h1 className={`project-page__title ${italiana.className}`}>{project.title}</h1>
          <p className="project-page__year">{project.year}</p>
          <p className="project-page__description">{project.description}</p>
        </div>
      </SceneGrade>
    </main>
  );
}

/** Shown for an address that is not a project. */
export function ProjectNotFound() {
  return (
    <main className="project-page project-page--missing">
      <PageHeader href="/projects" />
      <div className="project-page__info">
        <h1 className={`project-page__title ${italiana.className}`}>Project not Found!</h1>
        <p className="project-page__description">The project you&apos;re looking for doesn&apos;t exist.</p>
      </div>
    </main>
  );
}

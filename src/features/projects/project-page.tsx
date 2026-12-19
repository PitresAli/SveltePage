"use client";

import { Italiana } from "next/font/google";
import { useEffect } from "react";
import { ProjectCover } from "@/components/project-cover";
import { PageChrome, PageHeader } from "@/components/page-header";
import { SceneGrade } from "@/components/scene-grade";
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
  const image = project.lastFrameImage || project.images[0];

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
      <PageChrome toolboxTitle="Project toolbox" settings={projectToolbox} href="/projects" />
      <SceneGrade settings={projectGrade} className="project-page__scene">
        {image && (
          <ProjectCover
            className="project-page__cover"
            src={image}
            title={project.title}
            images={project.images.map((src) => ({
              src, title: project.title, subtitle: project.year, description: project.description,
            }))}
            style={{ filter: cover.hue && project.hueRotate ? `hue-rotate(${project.hueRotate}deg)` : undefined }}
          />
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

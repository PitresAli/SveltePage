import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProjectPage } from "@/features/projects/project-page";
import { projects } from "@/lib/content";

/** Projects without a hand-built page of their own (NOID, ARGO and Interface have one) share this page. */
const generic = projects.filter((project) => project.pageKind === "generic");

/** A project by its slug or, as the original site also accepted, its title; case does not matter. */
function lookup(param: string) {
  const wanted = decodeURIComponent(param).toLowerCase();
  return (
    projects.find((project) => project.slug === wanted) ?? projects.find((project) => project.title.toLowerCase() === wanted)
  );
}

// Cache Components needs at least one entry to prerender; "project" stands in (and is a 404) if there are none.
export function generateStaticParams() {
  return generic.length > 0 ? generic.map(({ slug }) => ({ slug })) : [{ slug: "project" }];
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: lookup(slug)?.title ?? "Project not found" };
}

export default async function GenericProjectPage({ params }: PageProps<"/projects/[slug]">) {
  // Awaited before anything renders, so an unknown slug answers with a real 404 status.
  const { slug } = await params;
  const project = lookup(slug);
  if (!project) notFound();
  // A title or a differently-cased slug moves to the project's real address.
  if (project.slug !== slug) redirect(`/projects/${project.slug}`);
  // Reached only if a hand-built page is missing: this page must not stand in for it.
  if (project.pageKind !== "generic") notFound();
  return <ProjectPage project={project} />;
}

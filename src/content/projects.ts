import type { StaticImageData } from "next/image";
import noidPortrait from "@/assets/noid/portrait.webp";
import argoHull from "@/assets/argo/hull-cover.webp";

type CaseStudy = {
  kind: "case-study";
  slug: string;
  href: `/projects/${string}`;
  title: string;
  description: string;
  year: string;
  /** Which surface the card and the page are set on. */
  theme: "noid" | "argo";
  cover: StaticImageData;
  coverAlt: string;
};

/** Work that is real but has nothing to photograph yet. Listed, not linked. */
type Study = {
  kind: "study";
  slug: string;
  title: string;
  description: string;
  year: string;
  status: string;
};

export type Project = CaseStudy | Study;

/** The work index, in display order. Add a project here and the home page picks it up. */
export const projects = [
  {
    kind: "case-study",
    slug: "noid",
    href: "/projects/noid",
    title: "NOID",
    description: "Humanoid robot concept and design",
    year: "2024",
    theme: "noid",
    cover: noidPortrait,
    coverAlt: "NOID from the shoulders up: a black glass head with two glowing ring-shaped eyes.",
  },
  {
    kind: "case-study",
    slug: "argo",
    href: "/projects/argo",
    title: "ARGO",
    description: "Underwater ROV, team project",
    year: "2026",
    theme: "argo",
    cover: argoHull,
    coverAlt: "The ARGO hull: a rounded shell with thruster openings, lit from above against deep blue.",
  },
  {
    kind: "study",
    slug: "interface-mouse",
    title: "Interface mouse",
    description:
      "A study in better computer interfaces. A mouse I started to learn PCB design, which is expanding into a real product prototype, exploring capacitive touch and what else it can be.",
    year: "2026",
    status: "in progress",
  },
  {
    kind: "study",
    slug: "interface-shoe",
    title: "Interface shoe",
    description: "Bachelor's thesis, an adaptive shoe.",
    year: "2027",
    status: "upcoming",
  },
] as const satisfies readonly Project[];

export const caseStudies = projects.filter((project) => project.kind === "case-study");
export const studies = projects.filter((project) => project.kind === "study");

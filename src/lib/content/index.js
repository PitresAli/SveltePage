import { env } from "$env/dynamic/public";
import { mediaOrigin, projectAssetPath } from "../media.js";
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

const asText = (value, fallback = "") =>
    typeof value === "string" ? value : fallback;
const inRange = (value, fallback, min, max) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const externalMedia = mediaOrigin(env.PUBLIC_R2_MEDIA_ORIGIN);
const baselineMedia = mediaOrigin(env.PUBLIC_R2_BASELINE_ORIGIN);
const publishedMedia = new Set([
    '/images/projects/projects/noid/hero.webp',
    '/videos/0001-0150-trans-opt.webm',
    '/videos/0001-0150-r-trans-opt.webm',
    '/videos/cover-lastframe.png',
    '/videos/projects/noid/FinalRender.webm'
]);
export const publishedMediaPath = value =>
    baselineMedia && publishedMedia.has(value) ? baselineMedia + value : value;

const assetPath = (value, fallback = "") =>
    publishedMediaPath(projectAssetPath(value, externalMedia, import.meta.env.DEV)) ||
    (baselineMedia && projectAssetPath(value, baselineMedia, import.meta.env.DEV)) ||
    fallback;

export const homeContent = {
    corners: (Array.isArray(homeData.corners) ? homeData.corners : []).map((item) => ({
        ...item,
        label: asText(item.label),
        route: asText(item.route, "/"),
        src: assetPath(item.src),
    })),
};

export const aboutContent = {
    paragraphs: (Array.isArray(aboutData.paragraphs) ? aboutData.paragraphs : [])
        .map((item) => ({ text: asText(item?.text) }))
        .filter((item) => item.text.trim()),
};

const projectItems = Array.isArray(projectsData.items) ? projectsData.items : [];
const dedicatedProjectRoutes = { noid: "noid", argo: "argo", interface: "interface" };

function slugFor(project, index) {
    const fallback = asText(project.title, `project-${index + 1}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `project-${index + 1}`;
    const slug = asText(project.slug, fallback);
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : fallback;
}

const usedProjectSlugs = new Set();
export const MyProjects = projectItems.map((project, index) => {
    const configuredPageKind = ["generic", "noid", "argo", "interface"].includes(project.pageKind)
        ? project.pageKind
        : "generic";
    const requestedSlug = slugFor(project, index);
    const conflictsWithDedicatedRoute = dedicatedProjectRoutes[requestedSlug]
        && dedicatedProjectRoutes[requestedSlug] !== configuredPageKind;
    const baseSlug = conflictsWithDedicatedRoute
        ? slugFor({ title: project.title, slug: "" }, index)
        : requestedSlug;
    let slug = baseSlug;
    let suffix = 2;
    while (
        usedProjectSlugs.has(slug)
        || (dedicatedProjectRoutes[slug] && dedicatedProjectRoutes[slug] !== configuredPageKind)
    ) {
        slug = `${baseSlug}-${suffix++}`;
    }
    usedProjectSlugs.add(slug);
    const pageKind = configuredPageKind !== "generic" && dedicatedProjectRoutes[slug] !== configuredPageKind
        ? "generic"
        : configuredPageKind;

    return {
        ...project,
        title: asText(project.title, "Untitled project"),
        slug,
        description: asText(project.description),
        year: asText(project.year),
        images: Array.isArray(project.images) ? project.images.map((image) => assetPath(image)).filter(Boolean) : [],
        videoSrc: assetPath(project.videoSrc),
        videoReverseSrc: assetPath(project.videoReverseSrc),
        lastFrameImage: assetPath(project.lastFrameImage),
        visible: project.visible !== false,
        order: index,
        hasDetailPage: project.hasDetailPage === true,
        pageKind,
    };
});

export const visibleProjects = MyProjects.filter((project) => project.visible);

export const galleryItems = (Array.isArray(galleryData.items) ? galleryData.items : [])
    .map((item) => ({
        ...item,
        src: assetPath(item.src, assetPath(item.fullSrc)),
        fullSrc: assetPath(item.fullSrc, assetPath(item.src)),
        title: asText(item.title),
        subtitle: asText(item.subtitle),
        description: asText(item.description),
        secondaryDescription: asText(item.secondaryDescription),
    }))
    .filter((item) => item.fullSrc);

export const noidContent = {
    intro: asText(noidData.intro),
    tagline: asText(noidData.tagline),
    description: asText(noidData.description),
    closingDescription: asText(noidData.closingDescription),
    footer: asText(noidData.footer),
    steps: (Array.isArray(noidData.steps) ? noidData.steps : []).map((step) => ({
        ...step,
        title: asText(step.title, "Untitled step"),
        shortTitle: asText(step.shortTitle, asText(step.title, "Step")),
        description: asText(step.description),
        groups: (Array.isArray(step.groups) ? step.groups : []).map((group) => ({
            ...group,
            title: asText(group.title),
            description: asText(group.description),
            images: (Array.isArray(group.images) ? group.images : []).map((src) => assetPath(src)).filter(Boolean),
        })),
        cell: {
            image: assetPath(step.cell?.image),
            scale: inRange(step.cell?.scale, 1, 0.2, 4),
            offsetX: inRange(step.cell?.offsetX, 0, -1.5, 1.5),
            offsetY: inRange(step.cell?.offsetY, 0, -1.5, 1.5),
            rotation: inRange(step.cell?.rotation, 0, -180, 180),
            brightness: inRange(step.cell?.brightness, 1, 0, 2.5),
            contrast: inRange(step.cell?.contrast, 1, 0, 2.5),
            vibrance: inRange(step.cell?.vibrance, 0, -1, 1),
            saturation: inRange(step.cell?.saturation, 1, 0, 2.5),
        },
    })),
};

export const argoNavigationContent = {
    ...argoData,
    title: asText(argoData.title, "ARGO"),
    statement: asText(argoData.statement),
    displayCount: inRange(argoData.displayCount, 6, 6, 16),
    sections: (Array.isArray(argoData.sections) ? argoData.sections : []).map((section) => ({
        href: asText(section.href),
        title: asText(section.title),
    })),
};
const allowedChallengeTypes = ["electronics", "sealing", "construction", "propeller", "buoyancy", "software"];
export const argoChallengeItems = (Array.isArray(argoChallengesData.items) ? argoChallengesData.items : []).map((item, index) => ({
    ...item,
    id: asText(item.id, `challenge-${index + 1}`),
    title: asText(item.title, "Untitled challenge"),
    image: assetPath(item.image),
    classKey: allowedChallengeTypes.includes(item.classKey) ? item.classKey : "construction",
    body: asText(item.body),
}));
export const argoDesignItems = (Array.isArray(argoDesignsData.items) ? argoDesignsData.items : []).map((item, index) => ({
    ...item,
    id: asText(item.id, `design-${index + 1}`),
    title: asText(item.title, "Untitled design"),
    image: assetPath(item.image),
    body: asText(item.body),
}));
const usedArgoLogKeys = new Set();
export const argoLogItems = (Array.isArray(argoLogData.items) ? argoLogData.items : []).map((item, index) => {
    const id = asText(item.id, `log-${index + 1}`);
    let key = id;
    let suffix = 2;
    while (usedArgoLogKeys.has(key)) key = `${id}-${index + 1}-${suffix++}`;
    usedArgoLogKeys.add(key);
    return {
        ...item,
        id,
        key,
        title: asText(item.title, "Untitled entry"),
        image: assetPath(item.image),
        body: asText(item.body),
    };
});
export const argoPageTitles = Object.fromEntries(
    (Array.isArray(argoData.sections) ? argoData.sections : []).map((section) => [
        section.href?.split("/").pop(),
        asText(section.title),
    ]),
);
export const interfaceContent = {
    title: asText(interfaceData.title, "better computer interface"),
    titleSize: inRange(interfaceData.titleSize, 5.2, 2.5, 5.2),
    titleWeight: inRange(interfaceData.titleWeight, 315, 200, 800),
    titleColor: /^#[0-9a-f]{6}$/i.test(interfaceData.titleColor ?? "") ? interfaceData.titleColor : "#111111",
    images: (Array.isArray(interfaceData.images) ? interfaceData.images : []).map((src) => assetPath(src)).filter(Boolean),
    gridOptions: {
        seam: inRange(interfaceData.gridOptions?.seam, 3, 1, 16),
        radius: inRange(interfaceData.gridOptions?.radius, 14, 0, 40),
        bevel: inRange(interfaceData.gridOptions?.bevel, 18, 4, 40),
        lift: inRange(interfaceData.gridOptions?.lift, 10, 0, 24),
        shadow: inRange(interfaceData.gridOptions?.shadow, 0.2, 0, 0.5),
    },
};
export const contactContent = contactData;
export const experimentalProjectsContent = experimentalProjectsData;

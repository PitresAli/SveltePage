import { renderMarkdownBlock } from "$lib/markdown.js";
import aboutRaw from "$lib/argo/about.md?raw";
import { argoChallengeItems, argoDesignItems } from "$lib/content/index.js";

export const challengeClasses = {
    electronics: {
        label: "ELECTRONICS",
        tint: [45, 120, 255, 0.6],
        accent: "rgba(120, 165, 255, 0.95)",
    },
    sealing: {
        label: "SEALING",
        tint: [35, 175, 155, 0.6],
        accent: "rgba(90, 215, 195, 0.95)",
    },
    construction: {
        label: "CONSTRUCTION",
        tint: [185, 155, 95, 0.58],
        accent: "rgba(215, 190, 130, 0.95)",
    },
    propeller: {
        label: "PROPELLER",
        tint: [255, 125, 55, 0.55],
        accent: "rgba(255, 160, 95, 0.95)",
    },
    buoyancy: {
        label: "BUOYANCY",
        tint: [115, 205, 255, 0.5],
        accent: "rgba(150, 220, 255, 0.95)",
    },
    software: {
        label: "SOFTWARE",
        tint: [155, 115, 255, 0.55],
        accent: "rgba(185, 150, 255, 0.95)",
    },
};

function dateLabelFromDate(date) {
    return date
        .toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
            year: "numeric",
            timeZone: "UTC",
        })
        .toUpperCase()
        .replace(",", "");
}

function parseDate(value) {
    const match = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (Number.isNaN(date.getTime())) return null;
    return date;
}

function contentEntry(item, fallbackClass = "construction") {
    const basename = String(item.id ?? item.title ?? "entry");
    const classKey = String(item.classKey ?? fallbackClass).toLowerCase();
    const body = String(item.body ?? "").trim();
    const date = parseDate(item.date || basename);
    return {
        basename,
        image: String(item.image ?? ""),
        classKey,
        theme: challengeClasses[classKey] ?? challengeClasses.construction,
        title: String(item.title ?? "Untitled entry"),
        date,
        dateLabel: date ? dateLabelFromDate(date) : "UNDATED",
        bodyHtml: renderMarkdownBlock(body),
    };
}

export const argoChallenges = argoChallengeItems.map((item) => contentEntry(item));

export const argoDesigns = argoDesignItems.map((item) => contentEntry(item));

export const about = {
    bodyHtml: renderMarkdownBlock(aboutRaw),
};

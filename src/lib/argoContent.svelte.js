import { renderMarkdownBlock } from "$lib/markdown.js";
import aboutRaw from "$lib/argo/about.md?raw";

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

function parseDate(basename) {
    const match = basename.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (Number.isNaN(date.getTime())) return null;
    return date;
}

function parseMarkdownFile(path, raw) {
    const basename = path.split("/").pop().replace(/\.md$/, "");
    const text = String(raw).trim();

    const image = text.match(/^image:\s*(.+)$/m)?.[1]?.trim() || "";
    const classKey =
        text.match(/^class:\s*(.+)$/m)?.[1]?.trim().toLowerCase() ||
        "construction";

    let title = "";
    let body = text;
    const titleMatch = text.match(/^#\s+(.+)$/m);
    if (titleMatch) {
        title = titleMatch[1].trim();
        body = text.slice(titleMatch.index + titleMatch[0].length);
    }
    body = body
        .replace(/^image:\s*.+$/m, "")
        .replace(/^class:\s*.+$/m, "")
        .trim();

    return {
        basename,
        image,
        classKey,
        theme: challengeClasses[classKey] ?? challengeClasses.construction,
        title,
        bodyHtml: renderMarkdownBlock(body),
    };
}

const challengeModules = import.meta.glob("/src/lib/argo/challenges/*.md", {
    query: "?raw",
    import: "default",
    eager: true,
});

const designModules = import.meta.glob("/src/lib/argo/designs/*.md", {
    query: "?raw",
    import: "default",
    eager: true,
});

const isNotReadme = (path) =>
    !path.split("/").pop().toUpperCase().startsWith("README");

export const argoChallenges = Object.entries(challengeModules)
    .filter(([path]) => isNotReadme(path))
    .sort(([pathA], [pathB]) => pathA.localeCompare(pathB))
    .map(([path, raw]) => parseMarkdownFile(path, raw));

export const argoDesigns = Object.entries(designModules)
    .filter(([path]) => isNotReadme(path))
    .map(([path, raw]) => {
        const entry = parseMarkdownFile(path, raw);
        const date = parseDate(entry.basename);
        entry.date = date;
        entry.dateLabel = date ? dateLabelFromDate(date) : "UNDATED";
        return entry;
    })
    .sort((a, b) => {
        if (!a.date && !b.date) return a.basename.localeCompare(b.basename);
        if (!a.date) return 1;
        if (!b.date) return -1;
        return a.date - b.date;
    });

export const about = {
    bodyHtml: renderMarkdownBlock(aboutRaw),
};

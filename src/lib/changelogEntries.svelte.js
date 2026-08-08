import { renderMarkdownBlock } from "./markdown.js";

const modules = import.meta.glob("/src/lib/changelog/*.md", {
    query: "?raw",
    import: "default",
    eager: true,
});

function prettifyTitle(name) {
    const cleaned = name
        .replace(/^\d{4}-\d{2}-\d{2}-?/, "")
        .replace(/[-_]+/g, " ")
        .trim();
    if (!cleaned) return "Untitled iteration";
    return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(date) {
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

const entries = Object.entries(modules)
    .filter(([path]) => !path.split("/").pop().toUpperCase().startsWith("README"))
    .map(([path, raw]) => {
        const basename = path.split("/").pop().replace(/\.md$/, "");
        const date = parseDate(basename);
        const text = String(raw).trim();

        const imageMatch = text.match(/^image:\s*(.+)$/m);
        const image = imageMatch ? imageMatch[1].trim() : "";

        let title = "";
        let body = text;
        const titleMatch = text.match(/^#\s+(.+)$/m);
        if (titleMatch) {
            title = titleMatch[1].trim();
            body = text.slice(titleMatch.index + titleMatch[0].length);
        }
        body = body.replace(/^image:\s*.+$/m, "");

        return {
            basename,
            date,
            dateLabel: date ? formatDate(date) : "UNDATED",
            image,
            title: title || prettifyTitle(basename),
            bodyHtml: renderMarkdownBlock(body),
        };
    })
    .sort((a, b) => {
        if (!a.date && !b.date) return b.basename.localeCompare(a.basename);
        if (!a.date) return 1;
        if (!b.date) return -1;
        return b.date - a.date;
    });

export const buildLog = {
    entries,
    iterationCount: entries.length,
    lastUpdated: entries[0]?.date ?? null,
};

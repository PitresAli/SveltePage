import { renderMarkdownBlock } from "./markdown.js";
import { argoLogItems } from "$lib/content/index.js";

function parseDate(value) {
    const match = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    return Number.isNaN(date.getTime()) ? null : date;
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

const entries = argoLogItems.map((item, index) => {
    const date = parseDate(item.date || item.id);
    return {
        basename: String(item.key ?? `log-${index + 1}`),
        date,
        dateLabel: date ? formatDate(date) : "UNDATED",
        image: typeof item.image === "string" ? item.image : "",
        title: typeof item.title === "string" ? item.title : "Untitled iteration",
        bodyHtml: renderMarkdownBlock(String(item.body ?? "")),
    };
});

export const buildLog = {
    entries,
    iterationCount: entries.length,
    lastUpdated: entries.reduce((latest, entry) =>
        entry.date && (!latest || entry.date > latest) ? entry.date : latest, null),
};

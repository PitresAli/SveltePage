export function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function inlineFormatting(text) {
    return escapeHtml(text)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/\[([^\]]+)\]\(([^)"']+)\)/g, (match, label, href) => {
            const isSafeUrl = /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href) && !href.startsWith("//");
            if (!isSafeUrl) return label;
            const safeHref = href.replace(/&/g, "&amp;");
            return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${label}</a>`;
        });
}

export function renderMarkdownBlock(source) {
    const lines = source.split(/\r?\n/);
    const html = [];
    let inList = false;

    const closeList = () => {
        if (inList) {
            html.push("</ul>");
            inList = false;
        }
    };

    for (const raw of lines) {
        const line = raw.trim();
        if (!line) {
            closeList();
            continue;
        }

        const heading = line.match(/^(#{1,6})\s+(.+)$/);
        if (heading) {
            closeList();
            const tag = heading[1].length <= 2 ? "h3" : "h4";
            html.push(`<${tag}>${inlineFormatting(heading[2])}</${tag}>`);
            continue;
        }

        if (/^[-*]\s+/.test(line)) {
            if (!inList) {
                html.push("<ul>");
                inList = true;
            }
            html.push(`<li>${inlineFormatting(line.replace(/^[-*]\s+/, ""))}</li>`);
            continue;
        }

        closeList();
        html.push(`<p>${inlineFormatting(line)}</p>`);
    }

    closeList();
    return html.join("");
}

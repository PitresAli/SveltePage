/**
 * A deliberately small Markdown renderer for editor-written copy: headings,
 * bullet lists, paragraphs, and inline code, bold, italics and links. All
 * text is escaped first, so the result is safe to inject as HTML.
 */

export const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inlineFormatting(text: string) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\(([^)"']+)\)/g, (_match, label: string, href: string) => {
      const safe = /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href) && !href.startsWith("//");
      return safe ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
    });
}

/** Render a block of Markdown to an HTML string. */
export function renderMarkdownBlock(source: string) {
  const html: string[] = [];
  let inList = false;
  const closeList = () => {
    if (inList) html.push("</ul>");
    inList = false;
  };

  for (const raw of source.split(/\r?\n/)) {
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
      if (!inList) html.push("<ul>");
      inList = true;
      html.push(`<li>${inlineFormatting(line.replace(/^[-*]\s+/, ""))}</li>`);
      continue;
    }

    closeList();
    html.push(`<p>${inlineFormatting(line)}</p>`);
  }

  closeList();
  return html.join("");
}

import type { ExportFormat, PaperSize } from "../platform/notes.ts";
import type { ProseDoc, ProseMark, ProseNode } from "./notes.ts";
import { toMarkdown, toPlain } from "./noteText.ts";

export type CopyKind = "markdown" | "text" | "rich";

const LETTER_REGIONS = new Set(["US", "CA", "MX", "PH", "CL", "CO"]);

export function paperForLocale(lang?: string): PaperSize {
    const tag = lang ?? (typeof navigator !== "undefined" ? navigator.language : "en-US");
    try {
        const region = new Intl.Locale(tag).maximize().region ?? "";
        return LETTER_REGIONS.has(region) ? "letter" : "a4";
    } catch {
        return "a4";
    }
}

export function availableFileFormats(native: boolean): ExportFormat[] {
    return native ? ["md", "txt", "docx", "pdf"] : ["md", "txt"];
}

function escapeHtml(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderHtmlMarks(text: string, marks: readonly ProseMark[] | undefined): string {
    let out = escapeHtml(text);
    if (!marks?.length) return out;
    for (const m of marks) {
        if (m.type === "bold") out = `<strong>${out}</strong>`;
        else if (m.type === "italic") out = `<em>${out}</em>`;
        else if (m.type === "underline") out = `<u>${out}</u>`;
        else if (m.type === "strike") out = `<s>${out}</s>`;
        else if (m.type === "highlight") out = `<mark>${out}</mark>`;
        else if (m.type === "code") out = `<code>${out}</code>`;
        else if (m.type === "link" && typeof m.attrs?.href === "string") {
            const href = m.attrs.href;
            if (/^(https?:|mailto:)/i.test(href)) {
                out = `<a href="${escapeHtml(href)}">${out}</a>`;
            }
        }
    }
    return out;
}

function renderHtmlNode(node: ProseNode): string {
    const children = () => (node.content ?? []).map(renderHtmlNode).join("");
    switch (node.type) {
        case "text":
            return renderHtmlMarks(node.text ?? "", node.marks);
        case "hardBreak":
            return "<br>";
        case "heading": {
            const lvl = Math.max(1, Math.min(6, Number(node.attrs?.level ?? 1)));
            return `<h${lvl}>${children()}</h${lvl}>`;
        }
        case "paragraph":
            return `<p>${children()}</p>`;
        case "bulletList":
            return `<ul>${children()}</ul>`;
        case "orderedList":
            return `<ol>${children()}</ol>`;
        case "listItem":
            return `<li>${children()}</li>`;
        case "taskList":
            return `<ul data-type="taskList">${children()}</ul>`;
        case "taskItem": {
            const checked = Boolean(node.attrs?.checked);
            const box = checked ? `<input type="checkbox" checked>` : `<input type="checkbox">`;
            return `<li data-type="taskItem" data-checked="${checked}"><label>${box}</label><div>${children()}</div></li>`;
        }
        case "blockquote":
            return `<blockquote>${children()}</blockquote>`;
        case "codeBlock":
            return `<pre><code>${escapeHtml((node.content ?? []).map((n) => n.text ?? "").join(""))}</code></pre>`;
        case "horizontalRule":
            return "<hr>";
        default:
            return children();
    }
}

export function docToHtml(doc: ProseDoc): string {
    return (doc.content ?? []).map(renderHtmlNode).join("");
}

export type ClipboardLike = {
    writeText: (text: string) => Promise<void>;
    write?: (items: unknown[]) => Promise<void>;
};

export async function copyAs(kind: CopyKind, doc: ProseDoc, html?: string, clipboard?: ClipboardLike): Promise<string> {
    const cb: ClipboardLike | undefined =
        clipboard ?? (typeof navigator !== "undefined" ? (navigator.clipboard as unknown as ClipboardLike) : undefined);
    if (!cb) throw new Error("Clipboard unavailable");

    if (kind === "markdown") {
        await cb.writeText(toMarkdown(doc));
        return "Copied as Markdown";
    }
    if (kind === "text") {
        await cb.writeText(toPlain(doc));
        return "Copied as text";
    }
    const richHtml = html ?? docToHtml(doc);
    const plain = toPlain(doc);
    if (cb.write && typeof ClipboardItem !== "undefined") {
        const item = new ClipboardItem({
            "text/html": new Blob([richHtml], { type: "text/html" }),
            "text/plain": new Blob([plain], { type: "text/plain" }),
        });
        await cb.write([item]);
    } else {
        await cb.writeText(plain);
    }
    return "Copied with formatting";
}

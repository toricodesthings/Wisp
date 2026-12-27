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

const tag = (name: string) => (inner: string) => `<${name}>${inner}</${name}>`;

function anchor(inner: string, mark: ProseMark): string {
    const href = mark.attrs?.href;
    if (typeof href !== "string" || !/^(https?:|mailto:)/i.test(href)) return inner;
    return `<a href="${escapeHtml(href)}">${inner}</a>`;
}

const HTML_MARKS = new Map<string, (inner: string, mark: ProseMark) => string>([
    ["bold", tag("strong")],
    ["italic", tag("em")],
    ["underline", tag("u")],
    ["strike", tag("s")],
    ["highlight", tag("mark")],
    ["code", tag("code")],
    ["link", anchor],
]);

function renderHtmlMarks(text: string, marks: readonly ProseMark[] = []): string {
    return marks.reduce((out, mark) => HTML_MARKS.get(mark.type)?.(out, mark) ?? out, escapeHtml(text));
}

const childHtml = (node: ProseNode): string => (node.content ?? []).map(renderHtmlNode).join("");
const element = (name: string) => (node: ProseNode) => tag(name)(childHtml(node));

function taskItem(node: ProseNode): string {
    const checked = Boolean(node.attrs?.checked);
    const box = checked ? `<input type="checkbox" checked>` : `<input type="checkbox">`;
    return `<li data-type="taskItem" data-checked="${checked}"><label>${box}</label><div>${childHtml(node)}</div></li>`;
}

const HTML_NODES = new Map<string, (node: ProseNode) => string>([
    ["text", (node) => renderHtmlMarks(node.text ?? "", node.marks)],
    ["hardBreak", () => "<br>"],
    ["heading", (node) => element(`h${Math.max(1, Math.min(6, Number(node.attrs?.level ?? 1)))}`)(node)],
    ["paragraph", element("p")],
    ["bulletList", element("ul")],
    ["orderedList", element("ol")],
    ["listItem", element("li")],
    ["taskList", (node) => `<ul data-type="taskList">${childHtml(node)}</ul>`],
    ["taskItem", taskItem],
    ["blockquote", element("blockquote")],
    [
        "codeBlock",
        (node) => `<pre><code>${escapeHtml((node.content ?? []).map((n) => n.text ?? "").join(""))}</code></pre>`,
    ],
    ["horizontalRule", () => "<hr>"],
]);

function renderHtmlNode(node: ProseNode): string {
    return (HTML_NODES.get(node.type) ?? childHtml)(node);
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

import type { ProseDoc, ProseMark, ProseNode } from "./notes.ts";

function escapeMd(text: string): string {
    return text.replace(/([\\*_[\]])/g, "\\$1");
}

function escapeLeadingMd(line: string): string {
    return line.replace(/^([#>-])(\s)/, "\\$1$2");
}

const wrap =
    (open: string, close = open) =>
    (text: string) =>
        `${open}${text}${close}`;

function codeSpan(text: string): string {
    const tick = text.includes("`") ? "``" : "`";
    const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
    return `${tick}${pad}${text}${pad}${tick}`;
}

function link(text: string, mark: ProseMark): string {
    const href = typeof mark.attrs?.href === "string" ? mark.attrs.href : "";
    return href ? `[${text}](${href})` : text;
}

const MD_MARKS = new Map<string, (text: string, mark: ProseMark) => string>([
    ["code", codeSpan],
    ["bold", wrap("**")],
    ["italic", wrap("*")],
    ["strike", wrap("~~")],
    ["highlight", wrap("==")],
    ["underline", wrap("<u>", "</u>")],
    ["link", link],
]);

function applyMdMarks(raw: string, marks: readonly ProseMark[] = []): string {
    const literal = marks.some((m) => m.type === "code");
    return marks.reduce((out, mark) => MD_MARKS.get(mark.type)?.(out, mark) ?? out, literal ? raw : escapeMd(raw));
}

type FormatOps = {
    inline: (nodes: readonly ProseNode[] | undefined) => string;
    block: (node: ProseNode, depth: number) => string;
    prefix: (listType: string, item: ProseNode, index: number) => string;
};

function renderList(node: ProseNode, depth: number, ops: FormatOps): string {
    const indent = "  ".repeat(depth);
    const lines: string[] = [];
    (node.content ?? []).forEach((item, idx) => {
        const prefix = ops.prefix(node.type, item, idx);
        const blocks = item.content ?? [];
        if (!blocks.length) {
            lines.push(`${indent}${prefix}`);
            return;
        }
        blocks.forEach((child, ci) => {
            if (child.type === "bulletList" || child.type === "orderedList" || child.type === "taskList") {
                lines.push(renderList(child, depth + 1, ops));
            } else if (ci === 0) {
                lines.push(`${indent}${prefix}${ops.inline(child.content)}`);
            } else {
                const sub = ops.block(child, depth + 1);
                if (sub) lines.push(`${indent}  ${sub}`);
            }
        });
    });
    return lines.join("\n");
}

function joinBlocks(doc: ProseDoc | null | undefined, render: (node: ProseNode) => string): string {
    return (doc?.content ?? [])
        .map(render)
        .filter((s, i, arr) => s !== "" || (i > 0 && i < arr.length - 1))
        .join("\n\n")
        .trimEnd();
}

function renderMdInline(nodes: readonly ProseNode[] | undefined): string {
    if (!nodes?.length) return "";
    return nodes
        .map((n) =>
            n.type === "text"
                ? applyMdMarks(n.text ?? "", n.marks)
                : n.type === "hardBreak"
                  ? "  \n"
                  : renderMdInline(n.content),
        )
        .join("");
}

const mdOps: FormatOps = {
    inline: renderMdInline,
    block: renderMdBlock,
    prefix: (kind, item, i) =>
        kind === "orderedList" ? `${i + 1}. ` : kind === "taskList" ? `- [${item.attrs?.checked ? "x" : " "}] ` : "- ",
};

type Block = (node: ProseNode, depth: number) => string;

const rawText = (node: ProseNode): string => (node.content ?? []).map((n) => n.text ?? "").join("");

function quote(node: ProseNode, depth: number, render: Block, line: (l: string) => string): string {
    return (node.content ?? [])
        .map((c) => render(c, depth))
        .join("\n\n")
        .split("\n")
        .map(line)
        .join("\n");
}

const MD_BLOCKS = new Map<string, Block>([
    [
        "heading",
        (node) => {
            const level = Math.max(1, Math.min(6, Number(node.attrs?.level ?? 1)));
            return `${"#".repeat(level)} ${renderMdInline(node.content)}`;
        },
    ],
    ["paragraph", (node) => escapeLeadingMd(renderMdInline(node.content))],
    ["bulletList", (node, depth) => renderList(node, depth, mdOps)],
    ["orderedList", (node, depth) => renderList(node, depth, mdOps)],
    ["taskList", (node, depth) => renderList(node, depth, mdOps)],
    ["blockquote", (node, depth) => quote(node, depth, renderMdBlock, (l) => (l ? `> ${l}` : ">"))],
    [
        "codeBlock",
        (node) => {
            const lang = typeof node.attrs?.language === "string" ? node.attrs.language : "";
            return `\`\`\`${lang}\n${rawText(node)}\n\`\`\``;
        },
    ],
    ["horizontalRule", () => "---"],
]);

function renderMdBlock(node: ProseNode, depth = 0): string {
    return MD_BLOCKS.get(node.type)?.(node, depth) ?? renderMdInline(node.content);
}

export function toMarkdown(doc: ProseDoc | null | undefined): string {
    return joinBlocks(doc, (b) => renderMdBlock(b));
}

function renderPlainInline(nodes: readonly ProseNode[] | undefined): string {
    if (!nodes?.length) return "";
    return nodes
        .map((n) => (n.type === "text" ? (n.text ?? "") : n.type === "hardBreak" ? "\n" : renderPlainInline(n.content)))
        .join("");
}

const plainOps: FormatOps = {
    inline: renderPlainInline,
    block: renderPlainBlock,
    prefix: (kind, item, i) =>
        kind === "orderedList" ? `${i + 1}. ` : kind === "taskList" ? (item.attrs?.checked ? "☑ " : "☐ ") : "• ",
};

const plainText: Block = (node) => renderPlainInline(node.content);

const PLAIN_BLOCKS = new Map<string, Block>([
    ["bulletList", (node, depth) => renderList(node, depth, plainOps)],
    ["orderedList", (node, depth) => renderList(node, depth, plainOps)],
    ["taskList", (node, depth) => renderList(node, depth, plainOps)],
    ["blockquote", (node, depth) => quote(node, depth, renderPlainBlock, (l) => `  ${l}`)],
    ["codeBlock", rawText],
    ["horizontalRule", () => "───"],
]);

function renderPlainBlock(node: ProseNode, depth = 0): string {
    return (PLAIN_BLOCKS.get(node.type) ?? plainText)(node, depth);
}

export function toPlain(doc: ProseDoc | null | undefined): string {
    return joinBlocks(doc, (b) => renderPlainBlock(b));
}

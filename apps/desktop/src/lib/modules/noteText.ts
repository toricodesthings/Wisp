import type { ProseDoc, ProseMark, ProseNode } from "./notes.ts";

function escapeMd(text: string): string {
    return text.replace(/([\\*_[\]])/g, "\\$1");
}

function escapeLeadingMd(line: string): string {
    return line.replace(/^([#>-])(\s)/, "\\$1$2");
}

function applyMdMarks(raw: string, marks: readonly ProseMark[] | undefined): string {
    if (!marks?.length) return escapeMd(raw);
    const hasCode = marks.some((m) => m.type === "code");
    let out = hasCode ? raw : escapeMd(raw);
    for (const mark of marks) {
        switch (mark.type) {
            case "code": {
                const tick = out.includes("`") ? "``" : "`";
                const pad = out.startsWith("`") || out.endsWith("`") ? " " : "";
                out = `${tick}${pad}${out}${pad}${tick}`;
                break;
            }
            case "bold":
                out = `**${out}**`;
                break;
            case "italic":
                out = `*${out}*`;
                break;
            case "strike":
                out = `~~${out}~~`;
                break;
            case "highlight":
                out = `==${out}==`;
                break;
            case "underline":
                out = `<u>${out}</u>`;
                break;
            case "link": {
                const href = typeof mark.attrs?.href === "string" ? mark.attrs.href : "";
                out = href ? `[${out}](${href})` : out;
                break;
            }
        }
    }
    return out;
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

function renderMdBlock(node: ProseNode, depth = 0): string {
    switch (node.type) {
        case "heading": {
            const level = Math.max(1, Math.min(6, Number(node.attrs?.level ?? 1)));
            return `${"#".repeat(level)} ${renderMdInline(node.content)}`;
        }
        case "paragraph":
            return escapeLeadingMd(renderMdInline(node.content));
        case "bulletList":
        case "orderedList":
        case "taskList":
            return renderList(node, depth, mdOps);
        case "blockquote":
            return (node.content ?? [])
                .map((c) => renderMdBlock(c, depth))
                .join("\n\n")
                .split("\n")
                .map((l) => (l ? `> ${l}` : ">"))
                .join("\n");
        case "codeBlock": {
            const lang = typeof node.attrs?.language === "string" ? node.attrs.language : "";
            const code = (node.content ?? []).map((n) => n.text ?? "").join("");
            return `\`\`\`${lang}\n${code}\n\`\`\``;
        }
        case "horizontalRule":
            return "---";
        default:
            return renderMdInline(node.content);
    }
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

function renderPlainBlock(node: ProseNode, depth = 0): string {
    switch (node.type) {
        case "heading":
        case "paragraph":
            return renderPlainInline(node.content);
        case "bulletList":
        case "orderedList":
        case "taskList":
            return renderList(node, depth, plainOps);
        case "blockquote":
            return (node.content ?? [])
                .map((c) => renderPlainBlock(c, depth))
                .join("\n\n")
                .split("\n")
                .map((l) => `  ${l}`)
                .join("\n");
        case "codeBlock":
            return (node.content ?? []).map((n) => n.text ?? "").join("");
        case "horizontalRule":
            return "───";
        default:
            return renderPlainInline(node.content);
    }
}

export function toPlain(doc: ProseDoc | null | undefined): string {
    return joinBlocks(doc, (b) => renderPlainBlock(b));
}

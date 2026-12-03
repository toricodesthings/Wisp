import type { ProseDoc } from "../../modules/notes.ts";

export type BlockStyle = "title" | "heading" | "body" | "quote" | "code";

export type FormatState = {
    style: BlockStyle;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
    highlight: boolean;
    bulletList: boolean;
    orderedList: boolean;
    taskList: boolean;
    link: boolean;
    linkHref: string;
    blockquote: boolean;
    inlineCode: boolean;
};

export const INITIAL_FORMAT: FormatState = {
    style: "body",
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    highlight: false,
    bulletList: false,
    orderedList: false,
    taskList: false,
    link: false,
    linkHref: "",
    blockquote: false,
    inlineCode: false,
};

export type NoteEditorHandle = {
    setStyle: (style: BlockStyle) => void;
    toggleBold: () => void;
    toggleItalic: () => void;
    toggleUnderline: () => void;
    toggleStrike: () => void;
    toggleHighlight: () => void;
    toggleBulletList: () => void;
    toggleOrderedList: () => void;
    toggleTaskList: () => void;
    toggleBlockquote: () => void;
    toggleCode: () => void;
    indent: () => void;
    clearFormatting: () => void;
    setLink: (href: string) => void;
    undo: () => void;
    redo: () => void;
    focus: () => void;
    getJSON: () => ProseDoc;
    getHTML: () => string;
};

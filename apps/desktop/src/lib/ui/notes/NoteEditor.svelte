<script module lang="ts">
    // A leaving view keeps its editor alive beside the new one; only the newest may report to the page.
    let newest = 0;
</script>

<script lang="ts">
    import type { Editor } from "@tiptap/core";
    import { untrack } from "svelte";
    import { on } from "svelte/events";
    import type { ProseDoc } from "../../modules/notes.ts";
    import { INITIAL_FORMAT, type BlockStyle, type FormatState, type NoteEditorHandle } from "./editorTypes.ts";

    type Props = {
        content: ProseDoc;
        autofocus?: boolean;
        meta?: { color: string; text: string } | null;
        onchange: (read: () => ProseDoc) => void;
        onformat?: (state: FormatState) => void;
        onready?: (handle: NoteEditorHandle | null) => void;
        onblur?: () => void;
        onflush?: () => void;
        ontyping?: () => void;
        onopenlink?: () => void;
    };

    let {
        content,
        autofocus = false,
        meta = null,
        onchange,
        onformat,
        onready,
        onblur,
        onflush,
        ontyping,
        onopenlink,
    }: Props = $props();

    function readFormat(editor: Editor): FormatState {
        let style: BlockStyle = "body";
        if (editor.isActive("heading", { level: 1 })) style = "title";
        else if (editor.isActive("heading", { level: 2 })) style = "heading";
        else if (editor.isActive("blockquote")) style = "quote";
        else if (editor.isActive("codeBlock")) style = "code";

        const linkAttrs = editor.getAttributes("link") as { href?: string };
        return {
            style,
            bold: editor.isActive("bold"),
            italic: editor.isActive("italic"),
            underline: editor.isActive("underline"),
            strike: editor.isActive("strike"),
            highlight: editor.isActive("highlight"),
            bulletList: editor.isActive("bulletList"),
            orderedList: editor.isActive("orderedList"),
            taskList: editor.isActive("taskList"),
            link: editor.isActive("link"),
            linkHref: typeof linkAttrs.href === "string" ? linkAttrs.href : "",
            blockquote: editor.isActive("blockquote"),
            inlineCode: editor.isActive("code"),
        };
    }

    function makeHandle(editor: Editor): NoteEditorHandle {
        return {
            setStyle(style) {
                const chain = editor.chain().focus();
                if (style === "title") chain.setHeading({ level: 1 }).run();
                else if (style === "heading") chain.setHeading({ level: 2 }).run();
                else if (style === "quote") chain.toggleBlockquote().run();
                else if (style === "code") chain.toggleCodeBlock().run();
                else chain.setParagraph().run();
            },
            toggleBold: () => void editor.chain().focus().toggleBold().run(),
            toggleItalic: () => void editor.chain().focus().toggleItalic().run(),
            toggleUnderline: () => void editor.chain().focus().toggleUnderline().run(),
            toggleStrike: () => void editor.chain().focus().toggleStrike().run(),
            toggleHighlight: () => void editor.chain().focus().toggleHighlight().run(),
            toggleBulletList: () => void editor.chain().focus().toggleBulletList().run(),
            toggleOrderedList: () => void editor.chain().focus().toggleOrderedList().run(),
            toggleTaskList: () => void editor.chain().focus().toggleTaskList().run(),
            toggleBlockquote: () => void editor.chain().focus().toggleBlockquote().run(),
            toggleCode: () => void editor.chain().focus().toggleCode().run(),
            indent() {
                if (editor.isActive("taskItem")) {
                    editor.chain().focus().sinkListItem("taskItem").run();
                } else if (editor.isActive("listItem")) {
                    editor.chain().focus().sinkListItem("listItem").run();
                } else {
                    editor.chain().focus().toggleBlockquote().run();
                }
            },
            clearFormatting: () => void editor.chain().focus().unsetAllMarks().clearNodes().run(),
            setLink(href) {
                const trimmed = href.trim();
                if (!trimmed) {
                    editor.chain().focus().extendMarkRange("link").unsetLink().run();
                    return;
                }
                const normalized = /^(https?:|mailto:)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
                editor.chain().focus().extendMarkRange("link").setLink({ href: normalized }).run();
            },
            undo: () => void editor.chain().focus().undo().run(),
            redo: () => void editor.chain().focus().redo().run(),
            focus: () => void editor.commands.focus(),
            getJSON: () => editor.getJSON() as ProseDoc,
            getHTML: () => editor.getHTML(),
        };
    }

    let live: Editor | null = null;

    $effect(() => {
        void meta;
        live?.view.dispatch(live.state.tr.setMeta("noteMeta", true));
    });

    function mountEditor(element: HTMLDivElement) {
        let destroyed = false;
        const offKeys = on(element, "keydown", onkeydown);
        let editor: Editor | null = null;
        // untrack: the attachment must not re-run (and rebuild the editor) when the saved doc flows back in
        const mine = ++newest;
        const initialContent = untrack(() => content);
        const startFocused = untrack(() => autofocus);

        void (async () => {
            const [
                { Editor: TipTapEditor, Extension },
                { default: StarterKit },
                { TaskList, TaskItem },
                { default: Highlight },
                { Placeholder },
            ] = await Promise.all([
                import("@tiptap/core"),
                import("@tiptap/starter-kit"),
                import("@tiptap/extension-list"),
                import("@tiptap/extension-highlight"),
                import("@tiptap/extensions"),
            ]);
            if (destroyed) return;

            const [{ Plugin }, { Decoration, DecorationSet }] = await Promise.all([
                import("@tiptap/pm/state"),
                import("@tiptap/pm/view"),
            ]);
            if (destroyed) return;

            const MetaLine = Extension.create({
                name: "metaLine",
                addProseMirrorPlugins() {
                    return [
                        new Plugin({
                            props: {
                                decorations(state) {
                                    const m = untrack(() => meta);
                                    if (!m) return null;
                                    const first = state.doc.firstChild;
                                    const at = first?.type.name === "heading" ? first.nodeSize : 0;
                                    return DecorationSet.create(state.doc, [
                                        Decoration.widget(
                                            at,
                                            () => {
                                                const line = document.createElement("div");
                                                line.className = "meta-line";
                                                const dot = document.createElement("span");
                                                dot.className = "dot";
                                                dot.style.setProperty("--c", m.color);
                                                const text = document.createElement("span");
                                                text.textContent = m.text;
                                                line.append(dot, text);
                                                return line;
                                            },
                                            { key: `${m.color}|${m.text}`, side: -1 },
                                        ),
                                    ]);
                                },
                            },
                        }),
                    ];
                },
            });

            const NoteShortcuts = Extension.create({
                name: "noteShortcuts",
                addKeyboardShortcuts() {
                    return {
                        "Mod-Shift-c": () => this.editor.commands.toggleTaskList(),
                        "Mod-Alt-1": () => this.editor.commands.setHeading({ level: 1 }),
                        "Mod-Alt-2": () => this.editor.commands.setHeading({ level: 2 }),
                        "Mod-Alt-0": () => this.editor.commands.setParagraph(),
                        "Mod-k": () => {
                            onopenlink?.();
                            return true;
                        },
                    };
                },
            });

            editor = new TipTapEditor({
                element,
                content: initialContent,
                autofocus: startFocused ? "start" : false,
                extensions: [
                    StarterKit.configure({
                        heading: { levels: [1, 2] },
                        link: { openOnClick: false, autolink: true },
                    }),
                    TaskList,
                    TaskItem.configure({ nested: true }),
                    Highlight,
                    Placeholder.configure({
                        placeholder: ({ editor: ed, node, pos }) => {
                            if (pos === 0 && node.type.name === "heading") return "Title";
                            return ed.state.doc.childCount <= 2
                                ? "Start writing. It saves as you go."
                                : "Start writing";
                        },
                    }),
                    NoteShortcuts,
                    MetaLine,
                ],
                onUpdate: ({ editor: ed }) => {
                    onchange(() => ed.getJSON() as ProseDoc);
                },
                // deferred: a blur transaction fires while Svelte tears the editor's DOM down, where state writes throw
                onTransaction: ({ editor: ed }) => {
                    queueMicrotask(() => {
                        if (!destroyed) onformat?.(readFormat(ed));
                    });
                },
                onBlur: () => {
                    onblur?.();
                },
            });

            live = editor;
            onready?.(makeHandle(editor));
            onformat?.(readFormat(editor));
        })();

        return () => {
            destroyed = true;
            offKeys();
            live = null;
            if (mine === newest) {
                onready?.(null);
                onformat?.(INITIAL_FORMAT);
            }
            if (editor) {
                editor.destroy();
                editor = null;
            }
            onflush?.();
        };
    }

    function onkeydown(e: KeyboardEvent) {
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            ontyping?.();
        }
    }
</script>

<div class="doc-host" {@attach mountEditor}></div>

<style>
    .doc-host {
        min-height: 100%;
        user-select: text;
    }

    .doc-host :global(.ProseMirror) {
        min-height: 280px;
        padding-bottom: 48px;
        font: 400 var(--t-sm)/1.7 var(--font-sans);
        color: var(--ink);
        caret-color: var(--accent);
    }

    .doc-host :global(.ProseMirror ::selection) {
        background: var(--note-sel);
    }

    .doc-host :global(.meta-line) {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 0 12px;
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
    }

    .doc-host :global(.meta-line .dot) {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: var(--c);
    }

    .doc-host :global(.ProseMirror h1) {
        font: 550 var(--t-lg)/1.2 var(--font-display);
        margin: 0 0 8px;
        color: var(--ink);
    }

    .doc-host :global(.ProseMirror h2) {
        margin: 16px 0 4px;
        font: 550 var(--t-md)/1.3 var(--font-display);
        color: var(--ink);
    }

    .doc-host :global(.ProseMirror p) {
        margin: 0 0 6px;
        color: color-mix(in oklab, var(--ink) 92%, transparent);
    }

    .doc-host :global(.ProseMirror strong) {
        font-weight: 600;
    }

    .doc-host :global(.ProseMirror mark) {
        background: var(--note-mark);
        color: inherit;
        border-radius: 4px;
        padding: 0 2px;
    }

    .doc-host :global(.ProseMirror a) {
        color: var(--accent);
        text-decoration: underline;
        text-underline-offset: 2px;
        cursor: pointer;
    }

    .doc-host :global(.ProseMirror blockquote) {
        margin: 8px 0;
        padding-left: 12px;
        box-shadow: inset 2px 0 0 color-mix(in oklab, var(--ink) 30%, transparent);
        color: var(--ink-soft);
    }

    .doc-host :global(.ProseMirror code) {
        font: 400 var(--t-xs)/1.4 var(--font-mono);
        padding: 1px 5px;
        border-radius: 5px;
        background: var(--item);
    }

    .doc-host :global(.ProseMirror pre) {
        margin: 8px 0;
        padding: 12px;
        border-radius: var(--r-row);
        background: var(--card);
        box-shadow: inset 0 0 0 1px var(--card-edge);
        overflow-x: auto;
    }

    .doc-host :global(.ProseMirror pre code) {
        padding: 0;
        background: none;
    }

    .doc-host :global(.ProseMirror hr) {
        border: 0;
        height: 1px;
        margin: 16px 0;
        background: var(--glass-edge);
    }

    .doc-host :global(.ProseMirror ul:not([data-type="taskList"])) {
        margin: 2px 0 6px;
        padding-left: 18px;
        list-style: disc;
    }

    .doc-host :global(.ProseMirror ol) {
        margin: 2px 0 6px;
        padding-left: 20px;
        list-style: decimal;
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"]) {
        margin: 2px 0 6px;
        padding: 0;
        list-style: none;
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"] ul[data-type="taskList"]) {
        padding-left: 24px;
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"] > li) {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        min-height: 28px;
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"] > li > label) {
        flex: none;
        margin-top: 4px;
        display: inline-flex;
        cursor: pointer;
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"] > li > label input[type="checkbox"]) {
        position: relative;
        appearance: none;
        width: 17px;
        height: 17px;
        margin: 0;
        border-radius: 6px;
        corner-shape: superellipse(1.3);
        box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--ink) 34%, transparent);
        background: transparent;
        cursor: pointer;
        display: grid;
        place-items: center;
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"] > li > label input[type="checkbox"]::before) {
        content: "";
        position: absolute;
        inset: -4px;
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"] > li > label input[type="checkbox"]:checked) {
        background: var(--accent);
        box-shadow: none;
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"] > li > label input[type="checkbox"]:checked::after) {
        content: "";
        width: 9px;
        height: 5px;
        border-left: 2px solid var(--accent-ink);
        border-bottom: 2px solid var(--accent-ink);
        transform: rotate(-45deg) translate(1px, -1px);
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"] > li > div) {
        flex: 1;
        min-width: 0;
    }

    .doc-host :global(.ProseMirror ul[data-type="taskList"] > li[data-checked="true"] > div p) {
        color: var(--ink-muted);
        text-decoration: line-through;
        text-decoration-color: color-mix(in oklab, var(--ink) 30%, transparent);
    }

    .doc-host :global(.ProseMirror .is-empty::before) {
        content: attr(data-placeholder);
        float: left;
        height: 0;
        pointer-events: none;
        color: var(--ink-muted);
        opacity: 0.78;
    }
</style>

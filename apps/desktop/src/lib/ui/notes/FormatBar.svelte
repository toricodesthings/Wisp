<script lang="ts">
    import Icon from "../Icon.svelte";
    import type { IconName } from "../icons.ts";
    import Menu, { type MenuItem } from "../Menu.svelte";
    import Button from "../primitives/Button.svelte";
    import { arrowStep } from "../primitives/arrows.ts";
    import type { BlockStyle, FormatState, NoteEditorHandle } from "./editorTypes.ts";

    type Props = {
        editor: NoteEditorHandle | null;
        format: FormatState;
        linkOpen?: boolean;
        onlinkchange?: (open: boolean) => void;
    };

    let { editor, format, linkOpen = false, onlinkchange }: Props = $props();

    let styleOpen = $state(false);
    let moreOpen = $state(false);
    let linkUrl = $state("");
    let styleBtnEl = $state<HTMLButtonElement | null>(null);
    let moreBtnEl = $state<HTMLButtonElement | null>(null);
    let activeTool = $state(0);

    const STYLE_LABELS: Record<BlockStyle, string> = {
        title: "Title",
        heading: "Heading",
        body: "Body",
        quote: "Quote",
        code: "Code",
    };

    const STYLE_ITEMS: MenuItem[] = [
        { id: "title", label: "Title", kbd: "Ctrl Alt 1" },
        { id: "heading", label: "Heading", kbd: "Ctrl Alt 2" },
        { id: "body", label: "Body", kbd: "Ctrl Alt 0" },
        { id: "quote", label: "Quote" },
        { id: "code", label: "Code" },
    ];

    const MORE_ITEMS: MenuItem[] = [
        { id: "quote", label: "Quote", icon: "quote" },
        { id: "code", label: "Inline code", icon: "code" },
        { id: "indent", label: "Indent", icon: "indent" },
        { id: "clear", label: "Clear formatting", icon: "clear", divider: true },
    ];

    type ToolDef = {
        idx: number;
        icon: IconName;
        label: string;
        key: "bold" | "italic" | "underline" | "strike" | "highlight" | "bulletList" | "orderedList" | "taskList";
        run: (ed: NoteEditorHandle) => void;
        sepBefore?: boolean;
    };

    const TOOLS: ToolDef[] = [
        { idx: 1, icon: "bold", label: "Bold (Ctrl+B)", key: "bold", run: (ed) => ed.toggleBold(), sepBefore: true },
        { idx: 2, icon: "italic", label: "Italic (Ctrl+I)", key: "italic", run: (ed) => ed.toggleItalic() },
        { idx: 3, icon: "underline", label: "Underline (Ctrl+U)", key: "underline", run: (ed) => ed.toggleUnderline() },
        { idx: 4, icon: "strike", label: "Strikethrough", key: "strike", run: (ed) => ed.toggleStrike() },
        {
            idx: 5,
            icon: "highlight",
            label: "Highlight",
            key: "highlight",
            run: (ed) => ed.toggleHighlight(),
            sepBefore: true,
        },
        {
            idx: 6,
            icon: "list",
            label: "Bulleted list",
            key: "bulletList",
            run: (ed) => ed.toggleBulletList(),
            sepBefore: true,
        },
        { idx: 7, icon: "olist", label: "Numbered list", key: "orderedList", run: (ed) => ed.toggleOrderedList() },
        {
            idx: 8,
            icon: "todo",
            label: "Checklist (Ctrl+Shift+C)",
            key: "taskList",
            run: (ed) => ed.toggleTaskList(),
        },
    ];

    function openLinkPopover() {
        linkUrl = format.linkHref;
        styleOpen = false;
        moreOpen = false;
        onlinkchange?.(!linkOpen);
    }

    function applyLink(e: Event) {
        e.preventDefault();
        editor?.setLink(linkUrl);
        onlinkchange?.(false);
    }

    function focusInput(el: HTMLInputElement) {
        linkUrl = format.linkHref;
        requestAnimationFrame(() => {
            el.focus();
            el.select();
        });
    }

    function handleMore(id: string) {
        if (!editor) return;
        if (id === "quote") editor.toggleBlockquote();
        else if (id === "code") editor.toggleCode();
        else if (id === "indent") editor.indent();
        else if (id === "clear") editor.clearFormatting();
    }

    function onToolbarKeydown(e: KeyboardEvent) {
        const bar = e.currentTarget as HTMLElement;
        const buttons = [...bar.querySelectorAll<HTMLButtonElement>(":scope > button, :scope > .anchor > button")];
        if (!buttons.length) return;
        const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (idx === -1) return;
        if (e.key === "Home") {
            e.preventDefault();
            activeTool = 0;
            buttons[0].focus();
            return;
        }
        if (e.key === "End") {
            e.preventDefault();
            activeTool = buttons.length - 1;
            buttons[activeTool].focus();
            return;
        }
        const ids = buttons.map((_, i) => i);
        const nextIdx = arrowStep(e, ids, idx);
        if (nextIdx !== null) {
            activeTool = nextIdx;
            buttons[nextIdx].focus();
        }
    }

    function tabIdx(i: number): number {
        return activeTool === i ? 0 : -1;
    }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
<div class="fmt" role="toolbar" aria-label="Formatting" tabindex="-1" onkeydown={onToolbarKeydown}>
    <span class="anchor">
        <button
            type="button"
            class={["style-btn", styleOpen && "open"]}
            aria-haspopup="menu"
            aria-expanded={styleOpen}
            tabindex={tabIdx(0)}
            bind:this={styleBtnEl}
            onfocus={() => (activeTool = 0)}
            onclick={() => {
                moreOpen = false;
                onlinkchange?.(false);
                styleOpen = !styleOpen;
            }}
        >
            <span>{STYLE_LABELS[format.style]}</span>
            <Icon name="down" size={14} />
        </button>
        {#if styleOpen}
            <Menu
                items={STYLE_ITEMS}
                current={format.style}
                width={228}
                trigger={styleBtnEl}
                onpick={(id) => editor?.setStyle(id as BlockStyle)}
                onclose={() => (styleOpen = false)}
            >
                {#snippet item(entry, active)}
                    <span class={["style-preview", `s-${entry.id}`]}>{entry.label}</span>
                    {#if entry.kbd}
                        <kbd class="style-kbd">{entry.kbd}</kbd>
                    {/if}
                    <span class="style-check">
                        {#if active}
                            <Icon name="check" size={15} />
                        {/if}
                    </span>
                {/snippet}
            </Menu>
        {/if}
    </span>

    {#each TOOLS as t (t.key)}
        {#if t.sepBefore}
            <span class="tsep" role="separator" aria-orientation="vertical"></span>
        {/if}
        <Button
            variant="ghost"
            class="tool"
            pressed={format[t.key]}
            aria-label={t.label}
            tabindex={tabIdx(t.idx)}
            onfocus={() => (activeTool = t.idx)}
            onclick={() => editor && t.run(editor)}
        >
            <Icon name={t.icon} size={17} />
        </Button>
    {/each}

    <span class="tsep" role="separator" aria-orientation="vertical"></span>

    <span class="anchor">
        <Button
            variant="ghost"
            class="tool"
            pressed={format.link || linkOpen}
            aria-label="Link (Ctrl+K)"
            tabindex={tabIdx(9)}
            onfocus={() => (activeTool = 9)}
            onclick={openLinkPopover}
        >
            <Icon name="link" size={17} />
        </Button>
        {#if linkOpen}
            <form class="link-pop float" onsubmit={applyLink}>
                <input
                    type="url"
                    class="link-input"
                    placeholder="Paste a link"
                    bind:value={linkUrl}
                    {@attach focusInput}
                    onkeydown={(e) => {
                        if (e.key === "Escape") {
                            e.stopPropagation();
                            onlinkchange?.(false);
                            editor?.focus();
                        }
                    }}
                />
                <Button variant="control" size="chip" type="submit">Apply</Button>
            </form>
        {/if}
    </span>

    <span class="anchor">
        <Button
            variant="ghost"
            class="tool"
            pressed={moreOpen}
            aria-label="More formatting"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            tabindex={tabIdx(10)}
            onfocus={() => (activeTool = 10)}
            onclick={(e) => {
                moreBtnEl = e.currentTarget as HTMLButtonElement;
                styleOpen = false;
                onlinkchange?.(false);
                moreOpen = !moreOpen;
            }}
        >
            <Icon name="more" size={17} />
        </Button>
        {#if moreOpen}
            <Menu
                items={MORE_ITEMS}
                current=""
                align="end"
                width={200}
                trigger={moreBtnEl}
                onpick={handleMore}
                onclose={() => (moreOpen = false)}
            />
        {/if}
    </span>

    <span class="tsep" role="separator" aria-orientation="vertical"></span>

    <Button
        variant="ghost"
        class="tool"
        aria-label="Undo (Ctrl+Z)"
        tabindex={tabIdx(11)}
        onfocus={() => (activeTool = 11)}
        onclick={() => editor?.undo()}
    >
        <Icon name="undo" size={17} />
    </Button>
    <Button
        variant="ghost"
        class="tool"
        aria-label="Redo (Ctrl+Y)"
        tabindex={tabIdx(12)}
        onfocus={() => (activeTool = 12)}
        onclick={() => editor?.redo()}
    >
        <Icon name="redo" size={17} />
    </Button>
</div>

<style>
    .fmt {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 40px;
        padding: 0 4px;
        border-radius: 16px;
        corner-shape: superellipse(1.3);
        background: color-mix(in oklab, var(--ink) 4%, transparent);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
    }

    .anchor {
        position: relative;
        display: inline-flex;
    }

    .fmt :global(.tool) {
        width: 32px;
        height: 32px;
        padding: 0;
        border-radius: 10px;
        corner-shape: superellipse(1.3);
    }

    .tsep {
        width: 1px;
        height: 18px;
        margin: 0 5px;
        background: color-mix(in oklab, var(--ink) 12%, transparent);
    }

    .style-btn {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        width: 104px;
        height: 32px;
        padding: 0 8px 0 12px;
        border-radius: 10px;
        corner-shape: superellipse(1.3);
        background: var(--item);
        font: 500 13px/1 var(--font-display);
        color: var(--ink);
        cursor: pointer;
        transition: background-color 140ms var(--ease-fold);
    }

    .style-btn.open {
        background: color-mix(in oklab, var(--ink) 12%, transparent);
    }

    @media (hover: hover) {
        .style-btn:hover {
            background: color-mix(in oklab, var(--ink) 10%, transparent);
        }
    }

    .style-preview {
        flex: 1;
        min-width: 0;
    }

    .s-title {
        font: 550 19px/1 var(--font-display);
    }

    .s-heading {
        font: 550 15.5px/1 var(--font-display);
    }

    .s-body {
        font: 400 13.5px/1 var(--font-sans);
    }

    .s-quote {
        padding-left: 9px;
        box-shadow: inset 2px 0 0 color-mix(in oklab, var(--ink) 30%, transparent);
        font: 400 13.5px/1 var(--font-sans);
        color: var(--ink-soft);
    }

    .s-code {
        font: 400 12.5px/1 var(--font-mono);
        color: var(--ink-soft);
    }

    .style-kbd {
        font-size: 10.5px;
        padding: 2px 6px;
    }

    .style-check {
        width: 16px;
        display: inline-flex;
        justify-content: center;
        color: var(--accent);
    }

    .link-pop {
        position: absolute;
        bottom: calc(100% + 10px);
        right: 0;
        z-index: var(--layer-menu);
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 5px 6px 5px 10px;
        border-radius: 12px;
        corner-shape: superellipse(1.3);
    }

    .link-input {
        width: 196px;
        background: transparent;
        border: 0;
        font: 400 13px/1.3 var(--font-sans);
        color: var(--ink);
    }

    .link-input::placeholder {
        color: var(--ink-muted);
    }

    @media (prefers-reduced-motion: reduce) {
        .style-btn {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .style-btn {
        transition-duration: 1ms;
    }
</style>

<script lang="ts">
    import { on } from "svelte/events";
    import Shelf, { type Page } from "../island/Shelf.svelte";
    import type { ExportFormat } from "../platform/notes.ts";
    import { saveNoteAs } from "../platform/notes.ts";
    import { copyAs, type CopyKind } from "../modules/noteExport.ts";
    import { notes } from "../modules/notes.svelte.ts";
    import { inkLabel, inkVar, relativeTime, type NoteMeta } from "../modules/notes.ts";
    import Icon from "../ui/Icon.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import ExportMenu from "../ui/notes/ExportMenu.svelte";
    import FormatBar from "../ui/notes/FormatBar.svelte";
    import NoteBoard from "../ui/notes/NoteBoard.svelte";
    import NoteEditor from "../ui/notes/NoteEditor.svelte";
    import NoteMenu from "../ui/notes/NoteMenu.svelte";
    import NoteRecent from "../ui/notes/NoteRecent.svelte";
    import NoteShelf from "../ui/notes/NoteShelf.svelte";
    import NoteToast from "../ui/notes/NoteToast.svelte";
    import { INITIAL_FORMAT, type FormatState, type NoteEditorHandle } from "../ui/notes/editorTypes.ts";
    import { holdFocus } from "../platform/window.ts";
    import { hold } from "../ui/notes/hold.ts";

    let {
        onnavigate,
        onlook,
    }: {
        onnavigate: (page: Page) => void;
        onlook?: (x: number | null, y?: number) => void;
    } = $props();

    let editor = $state<NoteEditorHandle | null>(null);
    let format = $state<FormatState>(INITIAL_FORMAT);
    let linkOpen = $state(false);

    let menuNoteId = $state<string | null>(null);
    let menuMode = $state<"full" | "ink">("full");
    let menuTrigger = $state<HTMLElement | null>(null);
    let menuAnchorPos = $state<{ x: number; y: number } | null>(null);
    let exportNoteId = $state<string | null>(null);
    let exportTrigger = $state<HTMLElement | null>(null);
    let exportAnchorPos = $state<{ x: number; y: number } | null>(null);

    let stageEl = $state<HTMLDivElement>();
    let typing = $state(false);
    let typingTimer = 0;

    const currentMeta = $derived(notes.currentMeta);
    const isFresh = $derived(Boolean(notes.draft && notes.draft.id === notes.openId));
    const metaLine = $derived.by(() => {
        if (!currentMeta || isFresh) return null;
        const named = currentMeta.ink && notes.index.inks[currentMeta.ink];
        const label = named ? `${inkLabel(notes.index.inks, currentMeta.ink)} · ` : "";
        return { color: inkVar(currentMeta.ink), text: `${label}Edited ${relativeTime(currentMeta.updated)}` };
    });
    const recentNotes = $derived(
        notes.index.recent
            .map((id) => notes.index.notes.find((n) => n.id === id))
            .filter((n): n is NoteMeta => Boolean(n)),
    );
    const menuNote = $derived(
        menuNoteId
            ? (notes.index.notes.find((n) => n.id === menuNoteId) ??
                  (notes.draft?.id === menuNoteId ? notes.draft : null))
            : null,
    );

    function markTyping() {
        typing = true;
        clearTimeout(typingTimer);
        typingTimer = window.setTimeout(() => {
            typing = false;
        }, 2500);
    }

    function clearTyping() {
        if (!typing) return;
        typing = false;
        clearTimeout(typingTimer);
    }

    function mountNotes(stage: HTMLElement) {
        void notes.load();
        const offKeys = on(stage, "keydown", onKeyDown);
        const offMove = on(stage, "pointermove", clearTyping);
        const onVis = () => {
            if (document.hidden) void notes.flush();
        };
        document.addEventListener("visibilitychange", onVis);
        return () => {
            document.removeEventListener("visibilitychange", onVis);
            offKeys();
            offMove();
            clearTimeout(typingTimer);
            holdFocus(false);
            void notes.unmount();
        };
    }

    function isTextField(el: EventTarget | null): boolean {
        return (
            el instanceof HTMLElement && (el.isContentEditable || el.matches("input:not([type=checkbox]), textarea"))
        );
    }

    // The island window is non-activating: Windows only routes keys here while it holds focus.
    function onStageFocusIn(e: FocusEvent) {
        if (isTextField(e.target)) holdFocus(true);
    }

    function onStageFocusOut(e: FocusEvent) {
        if (isTextField(e.target) && !stageEl?.contains(e.relatedTarget as Node | null)) holdFocus(false);
    }

    function closeMenus() {
        menuNoteId = null;
        menuTrigger = null;
        menuAnchorPos = null;
        exportNoteId = null;
        exportTrigger = null;
        exportAnchorPos = null;
        linkOpen = false;
    }

    function anchorFor(trigger: HTMLElement): { x: number; y: number } | null {
        if (!stageEl) return null;
        const s = stageEl.getBoundingClientRect();
        const t = trigger.getBoundingClientRect();
        return { x: t.right - s.left, y: t.bottom - s.top };
    }

    function openNoteMenu(id: string, trigger: HTMLElement, mode: "full" | "ink" = "full") {
        exportNoteId = null;
        if (menuNoteId === id && menuMode === mode) {
            menuNoteId = null;
            return;
        }
        menuNoteId = id;
        menuMode = mode;
        menuTrigger = trigger;
        menuAnchorPos = anchorFor(trigger);
    }

    function openExportMenu(id: string, trigger: HTMLElement, beside = false) {
        if (!beside) menuNoteId = null;
        if (exportNoteId === id) {
            exportNoteId = null;
            return;
        }
        exportNoteId = id;
        exportTrigger = trigger;
        const pos = anchorFor(trigger);
        exportAnchorPos = pos ? { x: beside ? Math.min(840, pos.x + 224) : pos.x, y: pos.y } : null;
    }

    async function runCopy(id: string, kind: CopyKind) {
        closeMenus();
        try {
            const doc = await notes.bodyOf(id);
            const html = id === notes.openId ? editor?.getHTML() : undefined;
            const msg = await copyAs(kind, doc, html);
            notes.showToast(msg);
        } catch {
            notes.showToast("Couldn't copy", "Try again", () => void runCopy(id, kind));
        }
    }

    async function runSave(id: string, fmt: ExportFormat) {
        closeMenus();
        try {
            const meta = notes.index.notes.find((n) => n.id === id) ?? notes.draft;
            const doc = await notes.bodyOf(id);
            const html = id === notes.openId ? editor?.getHTML() : undefined;
            const saved = await saveNoteAs(fmt, meta?.title ?? "", doc, html);
            if (saved) notes.showToast(`Saved ${saved}`);
        } catch (err) {
            const text =
                fmt === "pdf"
                    ? "Couldn't make the PDF"
                    : err instanceof Error && err.message === "busy"
                      ? "Export already running"
                      : "Couldn't save";
            notes.showToast(text, "Try again", () => void runSave(id, fmt));
        }
    }

    function onKeyDown(e: KeyboardEvent) {
        const mod = e.ctrlKey || e.metaKey;
        if (mod && !e.altKey) {
            const k = e.key.toLowerCase();
            if (k === "n") {
                e.preventDefault();
                closeMenus();
                void notes.create();
                return;
            }
            if (k === "f") {
                e.preventDefault();
                if (notes.view === "closed" && notes.index.notes.length > 0) notes.toggleShelf();
                requestAnimationFrame(() =>
                    stageEl?.querySelector<HTMLInputElement>(".view:not([data-leaving]) .notes-search input")?.focus(),
                );
                return;
            }
            if (k === "\\") {
                e.preventDefault();
                notes.toggleShelf();
                return;
            }
            if (k === "s") {
                e.preventDefault();
                void notes.flush();
                return;
            }
        }
        if (e.key === "Escape") {
            if (menuNoteId || exportNoteId || linkOpen) {
                e.preventDefault();
                closeMenus();
                return;
            }
            if (notes.query) {
                e.preventDefault();
                notes.search("");
                return;
            }
            if (notes.view === "board") {
                e.preventDefault();
                notes.setBoard(false);
                return;
            }
            void notes.flush();
        }
    }
</script>

{#snippet pageControls()}
    <span class="right">
        <span class={["saved", notes.saveStatus]} role="status">
            {#if notes.saveStatus === "saving"}
                <i class="pulse" aria-hidden="true"></i>Saving
            {:else if notes.saveStatus === "failed"}
                <i class="ring" aria-hidden="true"></i>Couldn't save
            {:else}
                <Icon name="check" size={14} />Saved
            {/if}
        </span>
        <Button
            variant="ghost"
            size={36}
            pressed={menuNoteId === notes.openId && menuMode === "ink"}
            aria-label="Ink"
            aria-haspopup="menu"
            aria-expanded={menuNoteId === notes.openId && menuMode === "ink"}
            onclick={(e) => openNoteMenu(notes.openId, e.currentTarget as HTMLElement, "ink")}
        >
            <span class={["ink-dot", !currentMeta?.ink && "none"]} style="--c:{inkVar(currentMeta?.ink ?? null)}"
            ></span>
        </Button>
        <Button
            variant="ghost"
            size={36}
            pressed={exportNoteId === notes.openId && !menuNoteId}
            aria-label="Export"
            aria-haspopup="menu"
            aria-expanded={exportNoteId === notes.openId && !menuNoteId}
            onclick={(e) => openExportMenu(notes.openId, e.currentTarget as HTMLElement)}
        >
            <Icon name="export" size={18} />
        </Button>
        <Button
            variant="ghost"
            size={36}
            pressed={menuNoteId === notes.openId && menuMode === "full"}
            aria-label="Note options"
            aria-haspopup="menu"
            aria-expanded={menuNoteId === notes.openId && menuMode === "full"}
            onclick={(e) => openNoteMenu(notes.openId, e.currentTarget as HTMLElement)}
        >
            <Icon name="kebab" size={18} />
        </Button>
    </span>
{/snippet}

{#snippet editorPane(wideMeasure: boolean)}
    <div class={["sheet settle", wideMeasure ? "wide" : "desk"]}>
        {#key `${notes.openId}:${notes.docVersion}`}
            <NoteEditor
                content={notes.doc}
                autofocus={isFresh}
                meta={metaLine}
                onchange={(read) => notes.change(read)}
                onformat={(f) => (format = f)}
                onready={(h) => (editor = h)}
                onblur={() => void notes.flush()}
                onflush={() => void notes.flush()}
                ontyping={markTyping}
                onopenlink={() => (linkOpen = true)}
            />
        {/key}
    </div>
    <div class="dock">
        <FormatBar {editor} {format} {linkOpen} onlinkchange={(v) => (linkOpen = v)} />
    </div>
{/snippet}

<Shelf layout="horizon" page="notes" wide compactBottom {onnavigate} {onlook}>
    {#snippet body()}
        <div
            class="n-stage"
            data-typing={typing ? "true" : undefined}
            data-view={notes.view}
            bind:this={stageEl}
            onfocusin={onStageFocusIn}
            onfocusout={onStageFocusOut}
            {@attach mountNotes}
        >
            {#if notes.view === "board"}
                <div class="view" out:hold>
                    <NoteBoard
                        notes={notes.index.notes}
                        inks={notes.index.inks}
                        menuId={menuNoteId}
                        inkFilter={notes.inkFilter}
                        query={notes.query}
                        hits={notes.hits}
                        bodyFor={(id) => notes.cachedBody(id)}
                        ontoggleshelf={() => notes.toggleShelf()}
                        onleaveboard={() => notes.setBoard(false)}
                        onopen={(id) => void notes.open(id)}
                        onmenu={openNoteMenu}
                        oninkfilter={(ink) => notes.setInkFilter(ink)}
                        onsearch={(q) => notes.search(q)}
                        onmove={(id, to) => notes.move(id, to)}
                        ondelete={(id) => void notes.remove(id)}
                    />
                </div>
            {:else if notes.view === "desk"}
                <div class="view" out:hold>
                    <div class="split">
                        <NoteShelf
                            notes={notes.index.notes}
                            inks={notes.index.inks}
                            openId={notes.openId}
                            menuId={menuNoteId}
                            inkFilter={notes.inkFilter}
                            query={notes.query}
                            hits={notes.hits}
                            ontoggleshelf={() => notes.toggleShelf()}
                            onboard={() => notes.setBoard(true)}
                            onopen={(id) => void notes.open(id)}
                            onmenu={openNoteMenu}
                            oninkfilter={(ink) => notes.setInkFilter(ink)}
                            onsearch={(q) => notes.search(q)}
                            onmove={(id, to) => notes.move(id, to)}
                            ondelete={(id) => void notes.remove(id)}
                        />
                        <section class="col page-col" aria-label={currentMeta?.title || "Note"}>
                            <div class="row34">
                                {@render pageControls()}
                            </div>
                            {@render editorPane(false)}
                        </section>
                    </div>
                </div>
            {:else}
                <div class="view" out:hold>
                    <div class="col closed-col">
                        <div class="strip">
                            <div class="strip-left">
                                <Button
                                    variant="control"
                                    size={36}
                                    aria-label="Show notes (Ctrl \)"
                                    aria-expanded="false"
                                    disabled={notes.index.notes.length === 0}
                                    onclick={() => notes.toggleShelf()}
                                >
                                    <Icon name="panel" size={18} />
                                </Button>
                            </div>
                            <div class="strip-mid">
                                {#if !isFresh}
                                    <NoteRecent
                                        notes={recentNotes}
                                        openId={notes.openId}
                                        onopen={(id) => void notes.open(id)}
                                    />
                                {/if}
                            </div>
                            {@render pageControls()}
                        </div>
                        {@render editorPane(true)}
                    </div>
                </div>
            {/if}

            <NoteToast toast={notes.toast} onundo={() => notes.undo()} />

            <Button
                variant="lit"
                size={40}
                class="new-round"
                aria-label="New note (Ctrl N)"
                onclick={() => void notes.create()}
            >
                <Icon name="plus" size={18} />
            </Button>

            {#if menuNote && menuAnchorPos}
                <div class="pop-anchor" style="left:{menuAnchorPos.x}px;top:{menuAnchorPos.y}px">
                    <NoteMenu
                        note={menuNote}
                        mode={menuMode}
                        inks={notes.index.inks}
                        trigger={menuTrigger}
                        onink={(ink) => notes.setInk(menuNote.id, ink)}
                        onnameink={(ink, name) => notes.nameInk(ink, name)}
                        onpin={() => notes.pin(menuNote.id)}
                        onexport={() => menuTrigger && openExportMenu(menuNote.id, menuTrigger, true)}
                        onduplicate={() => void notes.duplicate(menuNote.id)}
                        ondelete={() => void notes.remove(menuNote.id)}
                        onclose={() => {
                            menuNoteId = null;
                            exportNoteId = null;
                        }}
                    />
                </div>
            {/if}

            {#if exportNoteId && exportAnchorPos}
                {@const targetId = exportNoteId}
                <div class="pop-anchor" style="left:{exportAnchorPos.x}px;top:{exportAnchorPos.y}px">
                    <ExportMenu
                        trigger={exportTrigger}
                        oncopy={(kind) => void runCopy(targetId, kind)}
                        onsave={(fmt) => void runSave(targetId, fmt)}
                        onclose={() => (exportNoteId = null)}
                    />
                </div>
            {/if}
        </div>
    {/snippet}
</Shelf>

<style>
    .n-stage {
        position: relative;
        width: 100%;
        height: 436px;
    }

    .view {
        position: relative;
        height: 100%;
    }

    @media (prefers-reduced-motion: no-preference) {
        :global(:root:not([data-calm="true"])) .view:global([data-leaving]) :global(.settle) {
            animation: leave 200ms var(--ease-fold) forwards;
            animation-delay: calc(min(var(--i, 0), 8) * 16ms);
        }
    }

    @keyframes leave {
        to {
            opacity: 0;
            translate: var(--settle-x, 0px) var(--settle-y, 14px);
            scale: var(--settle-s, 0.97);
        }
    }

    .split {
        display: grid;
        grid-template-columns: 236px minmax(0, 1fr);
        column-gap: 16px;
        height: 100%;
    }

    .col {
        position: relative;
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
    }

    .closed-col {
        height: 100%;
    }

    .row34 {
        display: flex;
        align-items: center;
        height: 36px;
        flex: none;
    }

    .strip {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        height: 36px;
        flex: none;
        transition: opacity 220ms var(--ease-fold);
    }

    .strip-left {
        display: flex;
        gap: 8px;
    }

    .strip-mid {
        display: flex;
        justify-content: center;
    }

    .right {
        margin-left: auto;
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .saved {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-right: 8px;
        font: 500 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
    }

    .ink-dot {
        width: 16px;
        height: 16px;
        border-radius: 999px;
        background: var(--c);
    }

    .ink-dot.none {
        background: none;
        box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--ink) 30%, transparent);
    }

    .pulse {
        display: inline-block;
        width: 6px;
        height: 6px;
        margin: 0 2px;
        border-radius: 999px;
        background: var(--accent);
    }

    .ring {
        display: inline-block;
        width: 7px;
        height: 7px;
        margin: 0 2px;
        border-radius: 999px;
        box-shadow: inset 0 0 0 1.5px var(--ink-muted);
    }

    .sheet {
        position: relative;
        flex: 1;
        min-height: 0;
        width: 100%;
        margin: 8px auto 0;
        overflow-y: auto;
        scrollbar-width: none;
        mask-image: linear-gradient(180deg, black 88%, transparent);
    }

    .sheet::-webkit-scrollbar {
        display: none;
    }

    .sheet.desk {
        max-width: 556px;
        margin-top: 2px;
        --settle-x: -144px;
        --settle-y: 0px;
        --settle-s: 1;
    }

    .sheet.wide {
        max-width: 620px;
        --settle-x: 144px;
        --settle-y: 0px;
        --settle-s: 1;
    }

    .dock {
        display: flex;
        justify-content: center;
        margin-top: 8px;
        flex: none;
    }

    .n-stage :global(.new-round) {
        position: absolute;
        z-index: 3;
        right: 0;
        bottom: 0;
        padding: 0;
    }

    .n-stage[data-view="desk"] :global(.new-round) {
        right: auto;
        left: 196px;
    }

    .pop-anchor {
        position: absolute;
        width: 0;
        height: 0;
        z-index: var(--layer-menu);
    }

    .n-stage[data-typing="true"] :global(.shelf-col),
    .n-stage[data-typing="true"] .strip,
    .n-stage[data-typing="true"] .row34,
    .n-stage[data-typing="true"] .dock :global(.tool:not(.pressed)),
    .n-stage[data-typing="true"] .dock :global(.style-btn),
    .n-stage[data-typing="true"] .dock :global(.tsep) {
        opacity: 0.35;
    }

    .n-stage :global(.shelf-col),
    .row34 {
        transition: opacity 220ms var(--ease-fold);
    }

    @media (prefers-reduced-motion: reduce) {
        .strip,
        .row34,
        .n-stage :global(.shelf-col) {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .strip,
    :global(:root[data-calm="true"]) .row34,
    :global(:root[data-calm="true"]) .n-stage :global(.shelf-col) {
        transition-duration: 1ms;
    }
</style>

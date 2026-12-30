<script lang="ts">
    import Pressable from "../primitives/Pressable.svelte";
    import TextField from "../primitives/TextField.svelte";
    import { INKS, INK_WORDS, inkLabel, inkVar, type Ink, type NoteMeta } from "../../modules/notes.ts";
    import Menu, { type MenuItem } from "../Menu.svelte";

    type Props = {
        note: NoteMeta;
        inks: Partial<Record<Ink, string>>;
        trigger?: HTMLElement | null;
        mode?: "full" | "ink";
        align?: "start" | "center" | "end";
        below?: boolean;
        onink: (ink: Ink | null) => void;
        onnameink: (ink: Ink, name: string) => void;
        onpin: () => void;
        onexport: () => void;
        onduplicate: () => void;
        ondelete: () => void;
        onclose: () => void;
    };

    let {
        note,
        inks,
        trigger = null,
        mode = "full",
        align = "end",
        below = true,
        onink,
        onnameink,
        onpin,
        onexport,
        onduplicate,
        ondelete,
        onclose,
    }: Props = $props();

    let editingInk = $state(false);
    let draftName = $state("");

    const swatches: (Ink | null)[] = [null, ...INKS];

    const items = $derived<MenuItem[]>(
        mode === "ink"
            ? []
            : [
                  { id: "pin", label: note.pinned ? "Unpin" : "Pin to top", icon: "tack" },
                  { id: "export", label: "Export", icon: "export", trailingIcon: "chevron", keepOpen: true },
                  { id: "duplicate", label: "Duplicate", icon: "copy" },
                  { id: "delete", label: "Delete", icon: "trash", divider: true, danger: true },
              ],
    );

    function beginNameEdit() {
        if (!note.ink) return;
        draftName = inks[note.ink] ?? "";
        editingInk = true;
    }

    function commitName(e: Event) {
        e.preventDefault();
        if (note.ink) onnameink(note.ink, draftName);
        editingInk = false;
    }

    function focusField(el: HTMLInputElement) {
        requestAnimationFrame(() => {
            el.focus();
            el.select();
        });
    }

    function pick(id: string) {
        if (id === "pin") onpin();
        else if (id === "export") onexport();
        else if (id === "duplicate") onduplicate();
        else if (id === "delete") ondelete();
    }
</script>

<Menu {items} current="" width={216} {align} {below} {trigger} onpick={pick} {onclose}>
    {#snippet header()}
        <div class="inks">
            {#each swatches as k (k ?? "none")}
                <Pressable
                    class={["swatch", !k && "none", k === note.ink && "on"]}
                    style="--c:{inkVar(k)}"
                    aria-pressed={k === note.ink}
                    aria-label={inkLabel(inks, k)}
                    onclick={() => {
                        onink(k);
                        editingInk = false;
                    }}
                ></Pressable>
            {/each}
        </div>
        <div class="ink-name caption">
            <span>{note.ink ? INK_WORDS[note.ink] : "No ink"}</span>
            {#if note.ink}
                {#if editingInk}
                    <form class="name-form" onsubmit={commitName}>
                        <TextField
                            type="text"
                            class="name-input"
                            placeholder="Name this ink"
                            maxlength={24}
                            bind:value={draftName}
                            {@attach focusField}
                            onblur={commitName}
                            onkeydown={(e) => {
                                if (e.key === "Escape") {
                                    e.stopPropagation();
                                    editingInk = false;
                                }
                            }}
                        />
                    </form>
                {:else}
                    <Pressable class={["name-btn", !inks[note.ink] && "act"]} onclick={beginNameEdit}>
                        {inks[note.ink] || "Name it"}
                    </Pressable>
                {/if}
            {/if}
        </div>
    {/snippet}
</Menu>

<style>
    .inks {
        display: flex;
        gap: 6px;
        padding: 6px 8px 4px;
    }

    :global(.pressable.swatch) {
        width: 22px;
        height: 22px;
        border-radius: 999px;
        background: var(--c);
        cursor: pointer;
    }

    :global(.pressable.swatch.none) {
        background: none;
        box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--ink) 30%, transparent);
    }

    :global(.pressable.swatch.on) {
        box-shadow:
            0 0 0 2px var(--surface-menu),
            0 0 0 3.5px var(--c);
    }

    .ink-name {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 4px 8px 6px;
    }

    :global(.pressable.name-btn) {
        font: 500 var(--t-xs)/1 var(--font-display);
        color: var(--ink);
        cursor: pointer;
    }

    :global(.pressable.name-btn.act) {
        color: var(--accent);
    }

    .name-form {
        flex: 1;
        display: flex;
        justify-content: flex-end;
    }

    :global(.text-field.name-input) {
        width: 112px;
        padding: 2px 6px;
        border-radius: 6px;
        border: 0;
        background: var(--item);
        font: 500 var(--t-xs)/1.2 var(--font-display);
        color: var(--ink);
        text-align: right;
    }
</style>

<script lang="ts">
    // The whole notification, centred under the eyes.
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import AppMark from "./AppMark.svelte";
    import type { Notice } from "./notices.ts";
    type Props = { notice: Notice; more?: number; onopen: () => void; onact: () => void };
    let { notice, more = 0, onopen, onact }: Props = $props();
</script>

<div class="letter">
    <button type="button" class="open settle" onclick={onopen} aria-label="Open {notice.app}: {notice.title}, {notice.body}">
        <span class="from"><AppMark {notice} size={20} />{notice.app}{#if more}<span>· {more} more</span>{/if}</span>
        <span class="title">{notice.title}</span>
        <span class="body">{notice.body}</span>
    </button>
    {#if notice.actions.length}
        <div class="acts settle" style:--i="2">
            {#each notice.actions as label, i (label)}
                <Button size="chip" variant={notice.hold && i === 0 ? "lit" : "control"} onclick={onact}>{label}</Button>
            {/each}
        </div>
    {/if}
</div>

<style>
    .letter {
        display: grid;
        justify-items: center;
        gap: 12px;
        padding: 0 24px 20px;
        text-align: center;
    }
    .open {
        display: grid;
        justify-items: center;
        gap: 8px;
        width: 100%;
        cursor: pointer;
        border-radius: 14px;
    }
    .from {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: var(--t-xs);
        color: var(--ink-muted);
    }
    .title {
        font: 550 var(--t-md)/1.2 var(--font-display);
    }
    .body {
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
        line-clamp: 3;
        font-size: var(--t-sm);
        line-height: 1.45;
        color: var(--ink-soft);
        text-wrap: balance;
    }
    .acts {
        display: flex;
        gap: 8px;
    }
</style>

<script lang="ts">
    // The whole notification, centred under the eyes.
    import Button from "../../../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import AppMark from "../../../app-kit/AppMark.svelte";
    import type { Notice } from "../../../app-kit/notices.ts";
    type Props = { notice: Notice; more?: number; onopen: () => void; onact: () => void };
    let { notice, more = 0, onopen, onact }: Props = $props();
</script>

<div class="letter">
    <button type="button" class="open settle" onclick={onopen} aria-label="Open {notice.app}: {notice.title}, {notice.body}">
        <span class="from">
            <AppMark {notice} size={40} glyph={24} />
            <span class="who">
                <span class="title">{notice.title}</span>
                <span class="app">{notice.app}{#if more}{" "}· {more} more{/if}</span>
            </span>
        </span>
        <span class="body">{notice.body}</span>
    </button>
    {#if notice.actions.length}
        <div class="acts settle" style:--i="2">
            {#each notice.actions as label, i (label)}
                <Button size="sm" variant={notice.hold && i === 0 ? "lit" : "control"} style="min-width:100%" onclick={onact}>{label}</Button>
            {/each}
        </div>
    {/if}
</div>

<style>
    .letter {
        display: grid;
        justify-items: center;
        gap: 16px;
        padding: 60px 24px 24px;
        text-align: center;
    }
    .open {
        display: grid;
        justify-items: center;
        gap: 12px;
        width: 100%;
        cursor: pointer;
        border-radius: 12px;
    }
    .from {
        display: flex;
        align-items: center;
        gap: 12px;
        max-width: 100%;
        text-align: left;
    }
    .who {
        display: grid;
        gap: 4px;
        min-width: 0;
    }
    .title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font: 550 var(--t-md)/20px var(--font-display);
    }
    .app {
        font-size: var(--t-xs);
        line-height: 16px;
        color: var(--ink-muted);
    }
    .body {
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
        line-clamp: 3;
        font-size: var(--t-sm);
        line-height: 20px;
        color: var(--ink-soft);
        text-wrap: balance;
    }
    .acts {
        display: grid;
        grid-auto-columns: 1fr;
        grid-auto-flow: column;
        gap: 8px;
    }
</style>

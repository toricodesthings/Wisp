<script lang="ts">
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import AppMark from "./AppMark.svelte";
    import { when, type Notice } from "./notices.ts";
    type Props = { notice: Notice; mark?: boolean; onopen: () => void; ondismiss: () => void };
    let { notice, mark = true, onopen, ondismiss }: Props = $props();
</script>

<div class="notice row">
    <button type="button" class="main" onclick={onopen} aria-label="Open {notice.app}: {notice.title}, {notice.body}">
        {#if mark}<AppMark {notice} size={32} />{/if}
        <span class="words">
            <span class="title">{notice.title}</span>
            <span class="body">{notice.body}</span>
        </span>
    </button>
    <span class="end">
        <span class="time">{when(notice.ago)}</span>
        <span class="x"><Button size={28} variant="ghost" aria-label="Clear {notice.title}" onclick={ondismiss}><Icon name="close" size={14} /></Button></span>
    </span>
</div>

<style>
    .notice {
        position: relative;
        padding: 8px 12px;
    }
    .main {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 12px;
        min-width: 0;
        text-align: left;
        cursor: pointer;
        border-radius: 9px;
    }
    .words {
        display: grid;
        gap: 4px;
        min-width: 0;
    }
    .title {
        font-size: var(--t-sm);
        line-height: 1.3;
    }
    .body {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: var(--t-xs);
        line-height: 1.3;
        color: var(--ink-muted);
    }
    .end {
        display: grid;
        flex: none;
        width: 44px;
        place-items: center end;
    }
    .end > * {
        grid-area: 1 / 1;
    }
    .time {
        font-size: var(--t-xs);
        color: var(--ink-muted);
        white-space: nowrap;
    }
    .x {
        opacity: 0;
    }
    .notice:hover,
    .notice:focus-within {
        background: var(--row-hover);
    }
    .notice:is(:hover, :focus-within) .x {
        opacity: 1;
    }
    .notice:is(:hover, :focus-within) .time {
        opacity: 0;
    }
</style>

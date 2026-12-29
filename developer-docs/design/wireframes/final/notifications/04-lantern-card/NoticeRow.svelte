<script lang="ts">
    import Icon from "../../../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import AppMark from "../../../app-kit/AppMark.svelte";
    import { when, type Notice } from "../../../app-kit/notices.ts";
    type Props = { notice: Notice; onopen: () => void; ondismiss: () => void };
    let { notice, onopen, ondismiss }: Props = $props();
</script>

<div class="notice row">
    <AppMark {notice} size={40} glyph={24} />
    <div class="words">
        <span class="top"><span class="title">{notice.title}</span><span class="time">{when(notice.ago)}</span></span>
        <span class="body">{notice.body}</span>
    </div>
    <span class="open">
        <Button size="chip" aria-label="Open {notice.app}: {notice.title}, {notice.body}" onclick={onopen}><span>Open<span class="app">{" "}{notice.app}</span></span></Button>
    </span>
    <Button size={28} variant="ghost" class="dismiss" aria-label="Clear {notice.title}" onclick={ondismiss}><Icon name="close" size={18} /></Button>
</div>

<style>
    .notice {
        position: relative;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px;
        border-radius: 12px;
    }
    .words {
        display: grid;
        flex: 1;
        min-width: 0;
    }
    .top {
        display: flex;
        align-items: center;
        gap: 12px;
    }
    .title,
    .body {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .title {
        flex: 1;
        font: 550 var(--t-sm)/20px var(--font-display);
    }
    .body {
        font-size: var(--t-sm);
        line-height: 20px;
        color: var(--ink-soft);
    }
    .time {
        font-size: var(--t-xs);
        font-variant-numeric: tabular-nums;
        color: var(--ink-muted);
        white-space: nowrap;
    }
    /* Out of the layout but still reachable by keyboard until the row is hovered or focused. */
    .open {
        position: absolute;
        right: 48px;
        opacity: 0;
        pointer-events: none;
    }
    /* The whole row is the Open button's hit area, so there is one control and one tab stop. */
    .open :global(.btn)::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: 12px;
    }
    /* A scaled button would become the hit area's box and shrink it mid-press. */
    .open :global(.btn:not(:disabled):active) {
        scale: none;
    }
    :global([data-layout="vertical"]) .app {
        display: none;
    }
    .notice :global(.dismiss) {
        z-index: 1;
        color: var(--ink-muted);
    }
    .notice:is(:hover, :focus-within) {
        background: var(--row-hover);
    }
    .notice:is(:hover, :focus-within) .open {
        position: static;
        opacity: 1;
        pointer-events: auto;
    }
    .notice:is(:hover, :focus-within) .time {
        display: none;
    }
    @media (hover: none) {
        .open {
            position: static;
            opacity: 1;
            pointer-events: auto;
        }
        .time {
            display: none;
        }
    }
</style>

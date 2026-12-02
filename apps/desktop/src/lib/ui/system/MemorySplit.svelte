<script lang="ts">
    import { memorySplit, type Memory } from "../../modules/system.ts";

    let { mem }: { mem: Memory } = $props();
    const s = $derived(memorySplit(mem));
    const w = (g: number) => `${(g / mem.totalGb) * 100}%`;
</script>

<div class="compo" role="img" aria-label="{s.used} GB in use, {s.cached} GB cached, {s.free} GB free">
    <s class="use" style:width={w(s.used)}></s>
    <s class="cache" style:width={w(s.cached)}></s>
    <s class="free"></s>
</div>
<div class="keys">
    <span style:width={w(s.used)}>In use</span>
    <span style:width={w(s.cached)}>Cached<b>{s.cached} GB</b></span>
    <span class="rest">Free<b>{s.free} GB</b></span>
</div>

<style>
    .compo {
        display: flex;
        height: 12px;
        gap: 3px;
    }

    s {
        border-radius: 999px;
        transition: width 600ms var(--ease-fold);
    }

    .use {
        background: var(--sys-room);
    }

    .cache {
        background: var(--sys-room-soft);
    }

    .free {
        flex: 1;
        background: var(--track);
    }

    .keys {
        margin-top: 12px;
        display: flex;
        gap: 3px;
    }

    span {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font: 400 11px/1 var(--font-sans);
        color: var(--ink-muted);
        white-space: nowrap;
    }

    b {
        font: 550 13px/1 var(--font-display);
        color: var(--ink);
        font-variant-numeric: tabular-nums;
    }

    .rest {
        flex: 1;
        align-items: flex-end;
    }

    @media (prefers-reduced-motion: reduce) {
        s {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) s {
        transition-duration: 1ms;
    }
</style>

<script lang="ts">
    import { settings } from "../settings.svelte.ts";
    import { parts } from "../time.ts";
    import type { PeekRight } from "./peek.ts";

    type Props = {
        now: Date;
        right: PeekRight;
    };
    let { now, right }: Props = $props();
    const t = $derived(parts(now, undefined, settings.clockFormat));
</script>

<div class="peek">
    <span class="display time">
        {t.main}{#if t.suffix}<span class="suffix">{t.suffix}</span>{/if}
    </span>
    <div class="center-gap" aria-hidden="true"></div>
    <span class={["right", right.truncate ? "track" : "display figure", right.tone]}>
        {right.text}
    </span>
</div>

<style>
    .peek {
        width: 100%;
        height: 48px;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        padding: 0 20px;
        pointer-events: none;
    }

    .center-gap {
        width: 96px;
        height: 48px;
    }

    .time,
    .figure {
        font-size: 20px;
        font-weight: 500;
        white-space: nowrap;
    }

    .suffix {
        font-family: var(--font-sans);
        font-size: 13px;
        font-weight: 400;
        color: var(--ink-muted);
        margin-left: 3px;
    }

    .right {
        justify-self: end;
        text-align: right;
    }

    .track {
        font-size: 13px;
        max-width: 120px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .accent {
        color: var(--accent);
    }

    .lunar {
        color: var(--lunar);
    }

    .ink {
        color: var(--ink);
    }

    .soft {
        color: var(--ink-soft);
    }
</style>

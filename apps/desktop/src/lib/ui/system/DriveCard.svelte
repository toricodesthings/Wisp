<script lang="ts">
    import { driveState, formatSize, type Drive } from "../../modules/system.ts";
    import Icon from "../Icon.svelte";
    import Skeleton from "../primitives/Skeleton.svelte";
    import Meter from "./Meter.svelte";

    type Props = { drive?: Drive; onopen?: () => void };
    let { drive, onopen }: Props = $props();
    const s = $derived(drive ? driveState(drive) : null);
</script>

{#if drive && s}
    <button type="button" class="drive carved" aria-label="Open {drive.letter}: in File Explorer" onclick={onopen}>
        <span class="top">
            <Icon name="drive" size={15} />
            <b>{drive.letter}:</b>
            <span class="name">{drive.name}</span>
            {#if drive.kind}<span class="kind">{drive.kind}</span>{/if}
            <span class="go"><Icon name="chevron" size={14} /></span>
        </span>
        <Meter pct={s.pct} tone={s.almostFull ? "full" : "room"} />
        <span class="bot">
            {#if s.almostFull}
                <span class="warn">Almost full · {formatSize(s.free)} left</span>
            {:else}
                {formatSize(s.free)} free
            {/if}
            <span class="of">of {formatSize(drive.totalGb)}</span>
        </span>
    </button>
{:else}
    <div class="drive carved">
        <span class="top"><Skeleton w={15} h={15} r={4} /><Skeleton w="12ch" /></span>
        <Meter pct={0} />
        <span class="bot"><Skeleton w="9ch" /></span>
    </div>
{/if}

<style>
    .drive {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 11px 13px 12px;
        text-align: left;
        cursor: pointer;
        transition: background-color 160ms var(--ease-fold);
    }

    .drive:hover,
    .drive:focus-visible {
        background: var(--card-hi);
    }

    .top,
    .bot {
        display: flex;
        align-items: center;
        gap: 7px;
        white-space: nowrap;
    }

    .top :global(.icon) {
        color: var(--ink-muted);
    }

    b {
        font: 600 13.5px/1 var(--font-display);
    }

    .name {
        font: 400 12.5px/1 var(--font-sans);
        color: var(--ink-soft);
    }

    .kind {
        margin-left: auto;
        font: 500 10px/1 var(--font-display);
        letter-spacing: 0.04em;
        padding: 3px 6px;
        border-radius: 6px;
        color: var(--ink-muted);
        background: color-mix(in oklab, var(--ink) 6%, transparent);
    }

    .go {
        display: none;
        color: var(--ink-muted);
    }

    .drive:hover .go,
    .drive:focus-visible .go {
        display: inline-flex;
    }

    .bot {
        font: 500 12px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
    }

    .of {
        margin-left: auto;
        color: var(--ink-muted);
        font-weight: 400;
    }

    .warn {
        color: var(--sys-warm);
    }

    @media (prefers-reduced-motion: reduce) {
        .drive {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .drive {
        transition-duration: 1ms;
    }
</style>

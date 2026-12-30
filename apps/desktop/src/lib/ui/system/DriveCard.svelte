<script lang="ts">
    import Pressable from "../primitives/Pressable.svelte";
    import { driveState, formatSize, type Drive } from "../../modules/system.ts";
    import Icon from "../Icon.svelte";
    import Skeleton from "../primitives/Skeleton.svelte";
    import Meter from "./Meter.svelte";

    type Props = { drive?: Drive; onopen?: () => void };
    let { drive, onopen }: Props = $props();
    const s = $derived(drive ? driveState(drive) : null);
</script>

{#if drive && s}
    <Pressable class="drive carved" aria-label="Open {drive.letter}: in File Explorer" onclick={onopen}>
        <span class="top">
            <Icon name="drive" size={14} />
            <b>{drive.letter}:</b>
            <span class="name">{drive.name}</span>
            {#if drive.kind}<span class="kind">{drive.kind}</span>{/if}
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
    </Pressable>
{:else}
    <div class="drive carved">
        <span class="top"><Skeleton w={15} h={15} r={4} /><Skeleton w="12ch" /></span>
        <Meter pct={0} />
        <span class="bot"><Skeleton w="9ch" /></span>
    </div>
{/if}

<style>
    .drive,
    :global(.pressable.drive) {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px;
        text-align: left;
        cursor: pointer;
        transition:
            background-color 160ms var(--ease-fold),
            scale 160ms var(--ease-fold);
    }

    .drive:focus-visible,
    :global(.pressable.drive:focus-visible) {
        background: var(--card-hi);
    }

    @media (hover: hover) {
        .drive:hover,
        :global(.pressable.drive:hover) {
            background: var(--card-hi);
        }
    }

    .top,
    .bot {
        display: flex;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
    }

    .top :global(.icon) {
        color: var(--ink-muted);
    }

    b {
        font: 600 var(--t-sm)/1 var(--font-display);
    }

    .name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        font: 400 var(--t-sm)/1 var(--font-sans);
        color: var(--ink-soft);
    }

    .kind {
        margin-left: auto;
        font: 500 var(--t-xs)/1 var(--font-sans);
        letter-spacing: 0.04em;
        padding: 2px 8px;
        border-radius: 999px;
        color: var(--ink-muted);
        background: color-mix(in oklab, var(--ink) 6%, transparent);
    }

    .bot {
        font: 500 var(--t-xs)/1 var(--font-sans);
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
        .drive,
        :global(.pressable.drive) {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .drive,
    :global(:root[data-calm="true"]) :global(.pressable.drive) {
        transition: var(--still);
    }
</style>

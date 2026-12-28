<script lang="ts">
    import type { Drive, SystemFrame } from "../../modules/system.ts";
    import CornerLink from "../CornerLink.svelte";
    import Marquee from "../Marquee.svelte";
    import Skeleton from "../primitives/Skeleton.svelte";
    import Dial from "./Dial.svelte";
    import DriveCard from "./DriveCard.svelte";
    import RamStick from "./RamStick.svelte";
    import HeatChip from "./HeatChip.svelte";

    type Tab = "cpu" | "gpu" | "mem";
    type Props = {
        frame: SystemFrame | null;
        onopen: (tab: Tab) => void;
        onopendrive: (d: Drive) => void;
        onallow?: () => void;
    };
    let { frame, onopen, onopendrive, onallow }: Props = $props();
</script>

{#snippet alcove(frame: SystemFrame, tab: Tab, name: string, pct: number, figure: string, unit: string)}
    <div class="alc row">
        <button type="button" class="hit" aria-label="Open {name} details" onclick={() => onopen(tab)}></button>
        <CornerLink />
        {#if tab === "mem"}
            <div class="mc">
                <span class="v">{figure}<span class="u">{unit}</span></span>
                <span class="k">{name}</span>
                <RamStick {pct} />
            </div>
        {:else}
            <Dial {pct} size={144} stroke={9}>
                <span class="v">{figure}<span class="u">{unit}</span></span>
                <span class="k">{name}</span>
            </Dial>
        {/if}
        <div class="meta">
            {#if tab === "mem"}
                <span class="ghz">{pct}% in use</span>
            {:else}
                {const p = $derived(frame[tab])}
                <HeatChip temp={p.temp} max={p.tmax} onallow={tab === "cpu" ? onallow : undefined} />
                {#if p.ghz}<span class="ghz">{p.ghz.toFixed(2)} GHz</span>{/if}
            {/if}
        </div>
        <div class="model">
            <Marquee
                text={tab === "mem" ? `of ${frame.mem.totalGb} GB` : frame[tab].name.replace(/^(AMD|NVIDIA) /, "")}
            />
        </div>
    </div>
{/snippet}

{#snippet pending(mem: boolean)}
    <div class="alc row">
        {#if mem}
            <div class="mc">
                <span class="v"><Skeleton w="3.2ch" h="0.75em" /></span>
                <span class="k"><Skeleton w="5em" /></span>
                <div class="stick stick-skel"><Skeleton w={160} h={65} r={12} /></div>
            </div>
        {:else}
            <Skeleton w={144} h={144} r={999} />
        {/if}
        <div class="meta"><Skeleton w="4ch" /></div>
        <div class="model"><Skeleton w="9em" /></div>
    </div>
{/snippet}

<div class="over">
    {#if frame}
        {const memPct = $derived(Math.round((frame.mem.usedGb / frame.mem.totalGb) * 100))}
        <div class="alcoves">
            {@render alcove(frame, "cpu", "CPU", frame.cpu.load, String(frame.cpu.load), "%")}
            {@render alcove(frame, "mem", "Memory", memPct, String(frame.mem.usedGb), "GB")}
            {@render alcove(frame, "gpu", "GPU", frame.gpu.load, String(frame.gpu.load), "%")}
        </div>
        <div class="drives">
            {#each frame.drives as d (d.letter)}
                <DriveCard drive={d} onopen={() => onopendrive(d)} />
            {/each}
        </div>
    {:else}
        <div class="alcoves" role="status" aria-label="Loading system">
            {@render pending(false)}
            {@render pending(true)}
            {@render pending(false)}
        </div>
        <div class="drives" aria-hidden="true">
            <DriveCard />
            <DriveCard />
            <DriveCard />
        </div>
    {/if}
</div>

<style>
    .over {
        height: 100%;
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .alcoves {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
        align-items: stretch;
    }

    .alc {
        position: relative;
        height: 100%;
        flex-direction: column;
        justify-content: center;
        gap: 0;
        padding: 8px;
        border-radius: 18px;
        transition:
            background-color 140ms var(--ease-fold),
            box-shadow 140ms var(--ease-fold),
            scale 100ms var(--ease-fold);
    }

    .alc:has(.hit:focus-visible) {
        background: var(--row-hover);
    }

    @media (hover: hover) {
        .alc:has(.hit:hover) {
            background: var(--row-hover);
            box-shadow:
                inset 0 1px 0 color-mix(in oklab, white 18%, transparent),
                inset 0 0 0 1px color-mix(in oklab, white 7%, transparent);
        }

        .alc:has(.hit:hover) :global(.dial) {
            scale: 1.025;
        }
    }

    .alc:has(.hit:active) {
        scale: 0.985;
    }

    .alc :global(.dial) {
        pointer-events: none;
        transition: scale 200ms var(--ease-unfold);
    }

    @media (prefers-reduced-motion: reduce) {
        .alc,
        .alc :global(.dial) {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .alc,
    :global(:root[data-calm="true"]) .alc :global(.dial) {
        transition-duration: 1ms;
    }

    .hit {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        cursor: pointer;
    }

    .v {
        font-size: var(--t-xl);
        font-weight: 450;
        line-height: 1;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .u {
        font-size: var(--t-sm);
        color: var(--ink-muted);
        margin-left: 2px;
    }

    .k {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        font: 500 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-soft);
    }

    .mc {
        height: 122px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        pointer-events: none;
    }

    .mc :global(.stick) {
        margin-top: 8px;
    }

    .stick-skel {
        line-height: 0;
    }

    .alc:has(.mc) .meta {
        margin-top: 0;
    }

    .meta {
        position: relative;
        z-index: 1;
        margin-top: -22px;
        height: 22px;
        display: flex;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
    }

    .ghz {
        font: 500 var(--t-xs)/1 var(--font-sans);
        font-variant-numeric: tabular-nums;
        color: var(--ink-soft);
    }

    .model {
        margin-top: 8px;
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
        width: 100%;
    }

    .model :global(.track) {
        margin-inline: auto;
    }

    .drives {
        flex: none;
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 1fr;
        gap: 8px;
    }
</style>

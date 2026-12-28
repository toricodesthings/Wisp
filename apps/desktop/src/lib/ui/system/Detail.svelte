<script lang="ts">
    import { system } from "../../modules/system.svelte.ts";
    import { heatColor, heatWord, type SystemFrame } from "../../modules/system.ts";
    import Marquee from "../Marquee.svelte";
    import Skeleton from "../primitives/Skeleton.svelte";
    import LastMinute from "./LastMinute.svelte";
    import MemorySplit from "./MemorySplit.svelte";
    import Meter from "./Meter.svelte";
    import Stat from "./Stat.svelte";
    import Threads from "./Threads.svelte";

    type Props = { tab: "cpu" | "gpu" | "mem"; frame: SystemFrame | null; onallow?: () => void; fresh?: boolean };
    let { tab, frame, onallow, fresh = false }: Props = $props();
    const m = $derived(frame?.mem);
    const memPct = $derived(m ? Math.round((m.usedGb / m.totalGb) * 100) : 0);
    const p = $derived(frame && tab !== "mem" ? frame[tab] : null);
    const series = $derived(system.series(tab));
</script>

<div class="detail" role={frame ? undefined : "status"} aria-label={frame ? undefined : "Loading system"}>
    <div class="bd">
        {#if !frame || !m}
            <div class="lead">
                <span class="v"><Skeleton w="3ch" h="0.8em" /></span>
                <Meter pct={0} thick />
                <span class="model"><Skeleton w="14em" /></span>
            </div>
            <div class="pair">
                <Skeleton w="100%" h={36} r={12} />
                <Skeleton w="100%" h={36} r={12} />
            </div>
        {:else if p}
            <div class="lead">
                <span class="v">{p.load}<span class="u">%</span></span>
                <Meter pct={p.load} tone="work" thick />
                <span class="model"><Marquee text={p.name} /></span>
            </div>
            <div class="pair">
                <Stat
                    icon="thermo"
                    color={heatColor(p.temp, p.tmax)}
                    figure={p.temp === null ? "—" : `${p.temp}°`}
                    tone={heatColor(p.temp, p.tmax)}
                    ring={fresh && tab === "cpu"}
                >
                    {#if p.temp === null}
                        No reading{#if tab === "cpu" && onallow}
                            · <button type="button" class="allow" onclick={onallow}>Allow</button>
                        {/if}
                    {:else}
                        <span style:color={heatColor(p.temp, p.tmax)}>{heatWord(p.temp, p.tmax)}</span>
                        · {p.tmax ? `${p.tmax}° max` : "no rated max"}
                    {/if}
                </Stat>
                <Stat icon="pulse" color="var(--accent)" figure={p.ghz ? p.ghz.toFixed(2) : "—"} unit="GHz">Speed</Stat>
            </div>
            <div class="breakdown">
                {#if tab === "cpu"}
                    <Threads threads={frame.cpu.threads} cores={frame.cpu.cores} />
                {:else}
                    <div class="foot">
                        <span>Video memory</span>
                        <span class="soft">
                            {frame.gpu.vram[0]} <span class="muted">of {frame.gpu.vram[1]} GB</span>
                        </span>
                    </div>
                    <Meter pct={Math.round((frame.gpu.vram[0] / frame.gpu.vram[1]) * 100)} thick />
                    {const g = $derived(frame.gpu)}
                    {#if g.watts !== null || g.limitPct !== null}
                        <div class="foot gap">
                            <span>Power</span>
                            <span class="soft">{g.watts !== null ? `${g.watts} W` : `${g.limitPct}% of limit`}</span>
                        </div>
                    {/if}
                {/if}
            </div>
        {:else}
            <div class="lead">
                <span class="v">{m.usedGb}<span class="u">GB</span></span>
                <Meter pct={memPct} tone="work" thick />
                <span class="model">{memPct}% of {m.totalGb} GB in use</span>
            </div>
            <div class="pair">
                <Stat icon="pulse" color="var(--sys-room)" figure={m.speed ? `${m.speed}` : "—"} unit="MT/s">
                    {m.ddr} speed
                </Stat>
                <Stat icon="memory" color="var(--sys-room)" figure={m.slots || "—"}>Slots in use</Stat>
            </div>
            <div class="breakdown"><MemorySplit mem={m} /></div>
        {/if}
    </div>
    {#if frame}
        <LastMinute {series} room={tab === "mem"} />
    {:else}
        <Skeleton w="100%" h="100%" r={18} />
    {/if}
</div>

<style>
    .detail {
        height: 100%;
        min-height: 0;
        display: grid;
        grid-template-columns: 300px minmax(0, 1fr);
        gap: 12px;
    }

    .bd {
        min-height: 0;
        display: flex;
        flex-direction: column;
        padding: 4px 4px 2px;
    }

    .lead {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .v {
        font-size: 48px;
        font-weight: 450;
        line-height: 1;
        font-variant-numeric: tabular-nums;
    }

    .u {
        font-size: 18px;
        color: var(--ink-muted);
        margin-left: 2px;
    }

    .lead :global(.meter) {
        margin: 4px 0 2px;
    }

    .model {
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-soft);
    }

    .pair {
        margin-top: 16px;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
    }

    .allow {
        color: var(--accent);
        font-weight: 500;
        cursor: pointer;
    }

    .breakdown {
        margin-top: auto;
    }

    .foot {
        margin-bottom: 8px;
        display: flex;
        justify-content: space-between;
        font: 500 var(--t-xs)/1 var(--font-sans);
        font-variant-numeric: tabular-nums;
        color: var(--ink-muted);
    }

    .foot.gap {
        margin: 12px 0 0;
    }

    .soft {
        color: var(--ink-soft);
    }

    .muted {
        color: var(--ink-muted);
    }
</style>

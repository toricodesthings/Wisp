<script lang="ts">
    import { system } from "../../modules/system.svelte.ts";
    import { mbps, reachState, type Net } from "../../modules/system.ts";
    import Icon from "../Icon.svelte";
    import Button from "../primitives/Button.svelte";
    import Skeleton from "../primitives/Skeleton.svelte";
    import Connection from "./Connection.svelte";
    import TwinMinute from "./TwinMinute.svelte";

    type Props = { net: Net | null; onspeed: () => void; onsettings: () => void };
    let { net, onspeed, onsettings }: Props = $props();
    const offline = $derived(net ? reachState(net) === "offline" : false);
    const down = $derived(system.series("down"));
    const up = $derived(system.series("up"));
</script>

{#if !net}
    <div class="detail" role="status" aria-label="Loading system">
        <Skeleton w="100%" h="100%" r={22} />
        <Skeleton w="100%" h="100%" r={22} />
    </div>
{:else}
    <div class="detail">
        <Connection {net} />
        <div class="right carved">
            <span class="micro-l">Last minute</span>
            <TwinMinute {down} {up} />
            <div class="foot">
                {#if offline}
                    <span class="last">
                        Nothing gets past the router
                        <b class="warn">Speed test needs the internet</b>
                    </span>
                    <Button size="sm" onclick={onsettings}>
                        <Icon name="sliders" size={14} />
                        <span>Network settings</span>
                    </Button>
                {:else}
                    <span class="last">
                        {net.last ? `Last test · ${net.last.ago}` : "No test yet"}
                        {#if net.last}<b>↓ {mbps(net.last.down)} · ↑ {mbps(net.last.up)} Mb/s</b>{/if}
                    </span>
                    <Button size="sm" onclick={onspeed}>
                        <Icon name="speed" size={15} />
                        <span>Speed test</span>
                        <Icon name="chevron" size={13} />
                    </Button>
                {/if}
            </div>
        </div>
    </div>
{/if}

<style>
    .detail {
        height: 100%;
        display: grid;
        grid-template-columns: 300px minmax(0, 1fr);
        gap: 12px;
    }

    .right {
        display: flex;
        flex-direction: column;
        padding: 14px 16px 12px;
    }

    .micro-l {
        font: 500 10px/1 var(--font-display);
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--ink-muted);
    }

    .right :global(.twin) {
        margin-top: 8px;
    }

    .foot {
        margin-top: auto;
        padding-top: 10px;
        border-top: 1px solid var(--track);
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .foot > :last-child {
        margin-left: auto;
    }

    .last {
        display: flex;
        flex-direction: column;
        gap: 5px;
        font: 400 11px/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .last b {
        font: 550 13px/1 var(--font-display);
        color: var(--ink);
        font-variant-numeric: tabular-nums;
    }

    .last b.warn {
        color: var(--sys-warm);
    }
</style>

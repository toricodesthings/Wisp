<script lang="ts">
    import { system } from "../../modules/system.svelte.ts";
    import { mbps, reachState, type Net } from "../../modules/system.ts";
    import Icon from "../Icon.svelte";
    import Button from "../primitives/Button.svelte";
    import Skeleton from "../primitives/Skeleton.svelte";
    import Connection from "./Connection.svelte";
    import CardHead from "../CardHead.svelte";
    import TwinMinute from "./TwinMinute.svelte";

    type Props = { net: Net | null; onspeed: () => void; onsettings: () => void };
    let { net, onspeed, onsettings }: Props = $props();
    const offline = $derived(net ? reachState(net) === "offline" : false);
    const down = $derived(system.series("down"));
    const up = $derived(system.series("up"));
</script>

{#if !net}
    <div class="detail" role="status" aria-label="Loading system">
        <Skeleton w="100%" h="100%" r={18} />
        <Skeleton w="100%" h="100%" r={18} />
    </div>
{:else}
    <div class="detail">
        <Connection {net} />
        <div class="right carved">
            <CardHead title="Last minute" />
            <TwinMinute {down} {up} />
            <div class="foot">
                {#if offline}
                    <span class="last">
                        Speed test
                        <b>Needs the internet</b>
                    </span>
                    <Button size="sm" onclick={onsettings}>
                        <Icon name="sliders" size={14} />
                        <span>Network settings</span>
                    </Button>
                {:else}
                    <span class="last">
                        {net.last ? `Last test · ${net.last.ago}` : "No test yet"}
                        {#if net.last}
                            <span class="vals">
                                <b><span class="a">↓</span> {mbps(net.last.down)}</b>
                                <b><span class="m">↑</span> {mbps(net.last.up)}</b>
                                <small>Mb/s</small>
                            </span>
                        {/if}
                    </span>
                    <Button size="sm" onclick={onspeed}>
                        <Icon name="speed" size={14} />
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
        min-height: 0;
        display: grid;
        grid-template-columns: 300px minmax(0, 1fr);
        gap: 12px;
    }

    .right {
        height: 100%;
        min-height: 0;
        display: flex;
        flex-direction: column;
        padding: 16px;
    }

    .right :global(.twin) {
        margin-top: 8px;
    }

    .foot {
        margin-top: auto;
        padding-top: 12px;
        border-top: 1px solid var(--track);
        display: flex;
        align-items: center;
        gap: 16px;
    }

    .foot > :global(.btn) {
        flex: none;
    }

    .last {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
        font: 400 var(--t-xs)/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .vals {
        display: flex;
        align-items: baseline;
        gap: 12px;
    }

    .last b {
        font: 550 var(--t-md)/1 var(--font-display);
        color: var(--ink);
        font-variant-numeric: tabular-nums;
    }

    .last small {
        font: 400 var(--t-xs)/1 var(--font-sans);
    }

    .a {
        color: var(--accent);
    }
</style>

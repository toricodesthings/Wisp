<script lang="ts">
    import { mbps, rate, reachState, unit, type Net } from "../../modules/system.ts";
    import Icon from "../Icon.svelte";

    let { net }: { net: Net } = $props();
    const SIGNAL = ["", "Weak signal", "Fair signal", "Good signal", "Strong signal"];
    const wifi = $derived(net.kind === "wifi");
    const bars = $derived(net.signal ?? 0);
    const state = $derived(reachState(net));
    const sub = $derived(
        wifi
            ? [SIGNAL[bars], net.band, `${rate(net.linkMbps)} link`].filter(Boolean).join(" · ")
            : `Wired · ${rate(net.linkMbps)} link`,
    );
    const arcs = [7, 14, 21];
    const lit = (i: number) => (i < bars ? "var(--accent)" : "var(--track)");
</script>

<div class="conn">
    <div class="hub">
        <div class="medal">
            {#if wifi}
                <svg width="40" height="40" viewBox="6 6 48 48" fill="none" role="img" aria-label={SIGNAL[bars]}>
                    {#each arcs as r, i (r)}
                        <path
                            d="M{30 - r * 0.92} {36 - r * 0.39}A{r} {r} 0 0 1 {30 + r * 0.92} {36 - r * 0.39}"
                            stroke={lit(i)}
                            stroke-width="3.4"
                            stroke-linecap="round"
                        />
                    {/each}
                    <circle cx="30" cy="37" r="2.6" fill={lit(0)} />
                </svg>
            {:else}
                <span class="wired"><Icon name="router" size={34} /></span>
            {/if}
        </div>
        <b class="name">{net.name}</b>
        <span class="sub">{sub}</span>
        <div class="hops">
            <span class="hop"
                ><i></i>Router{#if net.routerMs !== null}&nbsp;{net.routerMs} ms{/if}</span
            >
            {#if state === "offline"}
                <span class="hop bad"><i></i>No internet</span>
            {:else}
                <span class="hop">
                    <i></i>Internet{#if typeof net.internet === "object"}&nbsp;{net.internet.ms} ms{/if}
                </span>
            {/if}
        </div>
    </div>
    <div class="now carved">
        <div>
            <b><span class="a">↓</span> {mbps(net.downMbps)}<small>{unit(net.downMbps)}</small></b>
            <span>Download now</span>
        </div>
        <i></i>
        <div>
            <b><span class="m">↑</span> {mbps(net.upMbps)}<small>{unit(net.upMbps)}</small></b>
            <span>Upload now</span>
        </div>
    </div>
</div>

<style>
    .conn {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        padding: 6px 0 0;
        height: 100%;
    }

    .hub {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding-bottom: 12px;
    }

    .medal {
        display: grid;
        place-items: center;
        width: 76px;
        height: 76px;
        border-radius: 999px;
        background: var(--accent-soft);
    }

    .wired {
        display: inline-flex;
        color: var(--accent);
    }

    .name {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top: 12px;
        font: 550 20px/1 var(--font-display);
        white-space: nowrap;
    }

    .sub {
        margin-top: 8px;
        font: 400 12px/1 var(--font-sans);
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .hops {
        margin-top: 14px;
        display: flex;
        gap: 16px;
    }

    .hop {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font: 500 12px/1 var(--font-display);
        color: var(--ink-soft);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .hop i {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: var(--sys-mild);
    }

    .hop.bad i {
        background: var(--ink-muted);
    }

    .now {
        margin-top: auto;
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 1px 1fr;
        align-items: center;
        padding: 12px 0;
    }

    .now > i {
        height: 30px;
        background: var(--track);
    }

    .now > div {
        display: flex;
        flex-direction: column;
        gap: 6px;
        align-items: center;
    }

    .now b {
        font: 500 20px/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    small {
        font-size: 12px;
        color: var(--ink-muted);
        font-weight: 400;
        margin-left: 2px;
    }

    .now span {
        font: 400 11px/1 var(--font-sans);
        color: var(--ink-muted);
    }

    .a {
        color: var(--accent);
    }

    .m {
        color: var(--ink-muted);
    }
</style>

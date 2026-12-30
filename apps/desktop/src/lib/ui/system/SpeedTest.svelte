<script lang="ts">
    import { Spring } from "svelte/motion";
    import { MediaQuery } from "svelte/reactivity";
    import { PHASES, speed } from "../../modules/system.svelte.ts";
    import { mbps, sweep, type SpeedResult } from "../../modules/system.ts";
    import Icon from "../Icon.svelte";
    import Button from "../primitives/Button.svelte";
    import Dial from "./Dial.svelte";

    type Props = { last: SpeedResult | null; onback: () => void };
    let { last, onback }: Props = $props();

    const testing = $derived(speed.mode === "testing");
    const result = $derived(speed.mode === "result");
    const stopped = $derived(speed.mode === "stopped");
    const pingShown = $derived(testing ? (speed.phase > 0 ? speed.ping : null) : (last?.ping ?? null));
    const jitterShown = $derived(testing ? speed.jitter : (last?.jitter ?? 0));
    const target = $derived(testing ? speed.live : (last?.down ?? 0));
    const still = new MediaQuery("(prefers-reduced-motion: reduce)");
    const needle = Spring.of(() => target, { stiffness: 0.08, damping: 0.9 });
    const shown = $derived(still.current || document.documentElement.dataset.calm === "true" ? target : needle.current);
    const upShown = $derived(testing ? (speed.phase > 1 ? shown : null) : (last?.up ?? null));
    const where = $derived(testing && speed.city ? `Cloudflare · ${speed.city}` : (last?.where ?? "Cloudflare"));
    const sub = $derived(result ? "Just now" : testing ? "" : (last?.ago ?? "No test yet"));

    function onkeydown(e: KeyboardEvent) {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onback();
    }
</script>

<svelte:window {onkeydown} />

<div class="sp">
    <div class="top">
        <Button size="sm" aria-label="Back to Network" onclick={onback}>
            <Icon name="back" size={14} />
            <span>Network</span>
        </Button>
        <span class="where"><Icon name="globe" size={14} />{where}</span>
    </div>
    <div class={["main", !testing && !result && "past"]}>
        <div class="wing">
            <span class="k">Ping</span>
            <span class={["v", pingShown === null && "wait"]}>
                {pingShown === null ? "—" : Math.round(pingShown)}<small>ms</small>
            </span>
            <span class="p caption">
                {pingShown === null ? "Measuring first" : `Jitter ${Math.round(jitterShown)} ms`}
            </span>
        </div>
        <div class="mid">
            <Dial pct={testing || last ? sweep(shown) : 0} size={176} stroke={10} dim={!testing && !result}>
                <span class="v big">{testing || last ? mbps(shown) : "—"}</span>
                <span class="u">Mb/s</span>
                <span class="k">
                    {#if testing && speed.phase > 1}
                        <span class="m">↑</span> Upload
                    {:else}
                        <span class="a">↓</span> Download
                    {/if}
                </span>
                {#if sub}<span class="p caption">{sub}</span>{/if}
            </Dial>
            <div class="under">
                {#if testing}
                    <div class="phases">
                        {#each PHASES as p, i (p)}
                            <span class={[i < speed.phase && "done", i === speed.phase && "now"]}>
                                <s
                                    style:width="{i < speed.phase
                                        ? 100
                                        : i === speed.phase
                                          ? speed.progress * 100
                                          : 0}%"
                                ></s>
                                <em>{p}</em>
                            </span>
                        {/each}
                    </div>
                    <Button size="sm" onclick={() => speed.cancel()}>Cancel</Button>
                {:else}
                    <Button variant="lit" size="sm" onclick={() => speed.start()}>
                        <Icon name="speed" size={14} />
                        <span>{result ? "Test again" : stopped ? "Try again" : "Start test"}</span>
                    </Button>
                    <span class="sub caption">
                        {stopped ? `Test stopped · ${speed.reason}` : "Uses about 400 MB"}
                    </span>
                {/if}
            </div>
        </div>
        <div class="wing r">
            <span class="k"><span class="m">↑</span> Upload</span>
            <span class={["v", upShown === null && "wait"]}>
                {upShown === null ? "—" : mbps(upShown)}<small>Mb/s</small>
            </span>
            <span class="p caption">{upShown === null ? "After download" : "From this PC"}</span>
        </div>
    </div>
</div>

<style>
    .sp {
        height: 100%;
        display: flex;
        flex-direction: column;
    }

    .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 32px;
    }

    .where {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 30px;
        padding: 0 12px 0 8px;
        border-radius: 999px;
        background: var(--item);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 8%, transparent);
        font: 500 var(--t-sm)/1 var(--font-display);
        color: var(--ink-soft);
    }

    .main {
        flex: 1;
        display: grid;
        grid-template-columns: 1fr 236px 1fr;
        align-items: start;
        align-content: center;
    }

    .wing {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-top: 36px;
    }

    .wing.r {
        align-items: flex-end;
        text-align: right;
    }

    .k {
        font: 500 var(--t-sm)/1 var(--font-display);
        color: var(--ink-soft);
    }

    .v {
        font: 450 var(--t-2xl)/1 var(--font-display);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .v.big {
        font-size: var(--t-2xl);
    }

    .v.wait {
        color: var(--ink-muted);
    }

    small {
        font-size: var(--t-md);
        color: var(--ink-muted);
        margin-left: 3px;
    }

    .u {
        margin-top: -2px;
        font: 400 var(--t-sm)/1 var(--font-display);
        color: var(--ink-muted);
    }

    .sub {
        margin-top: 4px;
    }

    .p,
    .sub {
        white-space: nowrap;
    }

    .past .v {
        color: var(--ink-soft);
    }

    .a {
        color: var(--accent);
    }

    .m {
        color: var(--ink-muted);
    }

    .mid {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding-top: 4px;
    }

    .under {
        margin-top: -4px;
        width: 236px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
    }

    .phases {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 2fr 2fr;
        gap: 6px;
    }

    .phases > span {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .phases > span::before {
        content: "";
        height: 5px;
        border-radius: 999px;
        background: var(--track);
    }

    .phases s {
        position: absolute;
        top: 0;
        left: 0;
        height: 5px;
        border-radius: 999px;
        background: var(--accent);
    }

    em {
        text-align: center;
        font: 500 var(--t-xs)/1 var(--font-display);
        font-style: normal;
        color: var(--ink-muted);
    }

    .now em {
        color: var(--ink);
    }
</style>

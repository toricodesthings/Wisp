<script lang="ts">
    import { untrack } from "svelte";
    import type { Page } from "../island/Shelf.svelte";
    import Shelf from "../island/Shelf.svelte";
    import type { Reaction } from "../mascot/mood.ts";
    import { systemMood } from "../mascot/mood.ts";
    import type { EmotionName } from "../mascot/rig.ts";
    import { speed, system } from "../modules/system.svelte.ts";
    import { isHot, type PowerModeId } from "../modules/system.ts";
    import {
        openDrive,
        openNetworkSettings,
        openTaskManager,
        powerMode,
        setPowerMode,
        watchNetworkDetail,
    } from "../platform/system.ts";
    import Icon from "../ui/Icon.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Segmented from "../ui/primitives/Segmented.svelte";
    import Detail from "../ui/system/Detail.svelte";
    import NetworkPane from "../ui/system/NetworkPane.svelte";
    import Overview from "../ui/system/Overview.svelte";
    import PowerMode from "../ui/system/PowerMode.svelte";
    import SpeedTest from "../ui/system/SpeedTest.svelte";

    type Props = {
        onnavigate: (page: Page) => void;
        onclose: () => void;
        onlook?: (x: number | null, y?: number) => void;
        onfeel?: (emotion: EmotionName | null) => void;
        oncue?: (reaction: Reaction | null) => void;
        hidden?: boolean;
    };
    let { onnavigate, onclose, onlook, onfeel, oncue }: Props = $props();

    // Another window takes over, so Wisp steps aside instead of covering it.
    function handOff(open: () => void) {
        open();
        onclose();
    }

    type Tab = "over" | "cpu" | "gpu" | "mem" | "net";
    let tab = $state<Tab>("over");
    let speedView = $state(false);
    let mode = $state<PowerModeId>("balanced");

    const frame = $derived(system.frame);
    const hot = $derived(!!frame && (isHot(frame.cpu) || isHot(frame.gpu)));
    const netIcon = $derived<"wifi" | "router">(frame?.net.kind === "ethernet" ? "router" : "wifi");
    const TABS = $derived([
        { id: "over" as const, label: "Overview" },
        { id: "cpu" as const, label: "CPU", icon: "chip" as const, hot: !!frame && isHot(frame.cpu) },
        { id: "gpu" as const, label: "GPU", icon: "gpu" as const, hot: !!frame && isHot(frame.gpu) },
        { id: "mem" as const, label: "Memory", icon: "memory" as const },
        { id: "net" as const, label: "Network", icon: netIcon },
    ]);

    function pick(next: Tab) {
        if (next !== "net") speed.cancel();
        speedView = false;
        tab = next;
    }

    function back() {
        speed.cancel();
        speedView = false;
    }

    function mountSystem() {
        const stop = system.follow();
        void powerMode().then((m) => m && (mode = m));
        return () => {
            stop();
            watchNetworkDetail(false);
            speed.cancel();
            onfeel?.(null);
        };
    }

    // Pings and Wi-Fi lookups run only while the Network tab is the visible tab.
    function watchNetwork() {
        watchNetworkDetail(tab === "net");
    }

    async function pickPower(next: PowerModeId) {
        const before = mode;
        mode = next;
        if (!(await setPowerMode(next))) mode = before;
    }

    const pageMood = $derived(systemMood({ hot, testing: speed.mode === "testing" }));
    function syncMood() {
        const next = pageMood;
        untrack(() => onfeel?.(next));
    }
</script>

<div class="sys-root" {@attach mountSystem} {@attach syncMood} {@attach watchNetwork}>
    <Shelf layout="horizon" page="system" wide compactBottom {onnavigate} {onlook}>
        {#snippet backdrop()}
            {#if hot}<div class="ember" aria-hidden="true"></div>{/if}
        {/snippet}

        {#snippet body()}
            <div class="stage">
                {#if !frame}
                    <!-- first sample arrives within a second -->
                {:else if tab === "over"}
                    <Overview {frame} onopen={pick} onopendrive={(d) => handOff(() => openDrive(d.letter))} />
                {:else if tab === "net"}
                    {#if speedView}
                        <SpeedTest last={frame.net.last} onback={back} />
                    {:else}
                        <NetworkPane
                            net={frame.net}
                            onspeed={() => (speedView = true)}
                            onsettings={() => handOff(openNetworkSettings)}
                        />
                    {/if}
                {:else}
                    <Detail {tab} {frame} />
                {/if}
            </div>
        {/snippet}

        {#snippet bottom()}
            <div class="dock">
                <div class="l"><PowerMode {mode} onpick={pickPower} /></div>
                <Segmented items={TABS} value={tab} label="System view" size="sm" onchange={pick} />
                <div class="r">
                    <Button size={32} aria-label="Open Task Manager" onclick={() => handOff(openTaskManager)}>
                        <Icon name="external" size={14} />
                    </Button>
                </div>
            </div>
        {/snippet}
    </Shelf>
</div>

<style>
    .sys-root {
        width: 100%;
    }

    .ember {
        position: absolute;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        border-radius: inherit;
        background: radial-gradient(
            120% 140% at 50% 120%,
            color-mix(in oklab, var(--sys-hot) 15%, transparent),
            transparent 62%
        );
    }

    .stage {
        position: relative;
        width: 688px;
        height: 284px;
        margin: 10px auto 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
    }

    .stage > :global(*) {
        flex: none;
    }

    .dock {
        height: 36px;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 10px;
    }

    .l {
        justify-self: start;
    }

    .r {
        justify-self: end;
    }
</style>

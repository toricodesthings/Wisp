<script lang="ts">
    import { untrack } from "svelte";
    import type { Page } from "../island/Shelf.svelte";
    import Shelf from "../island/Shelf.svelte";
    import type { Reaction } from "../mascot/mood.ts";
    import { systemMood } from "../mascot/mood.ts";
    import type { EmotionName } from "../mascot/rig.ts";
    import { sensors, speed, system } from "../modules/system.svelte.ts";
    import { settings } from "../settings.svelte.ts";
    import ConsentSheet from "../ui/system/ConsentSheet.svelte";
    import { isHot, type PowerModeId } from "../modules/system.ts";
    import {
        cpuTemperature,
        openDrive,
        openNetworkSettings,
        openTaskManager,
        powerMode,
        setPowerMode,
        watchNetworkDetail,
    } from "../platform/system.ts";
    import Icon from "../ui/Icon.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Skeleton from "../ui/primitives/Skeleton.svelte";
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
    let mode = $state<PowerModeId | null | undefined>(undefined);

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
        cpuTemperature(settings.cpuTemperature);
        void sensors.refresh().then(() => sensors.update());
        void powerMode().then((m) => (mode = m));
        return () => {
            stop();
            sensors.close();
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

    const pageMood = $derived(systemMood({ hot, testing: speed.mode === "testing", sheet: sensors.sheet }));
    function syncMood() {
        const next = pageMood;
        untrack(() => onfeel?.(next));
    }

    // The first reading after Allow lights the wisp up once.
    function cheerFirstReading() {
        if (sensors.fresh) untrack(() => oncue?.({ emotion: "happy", ms: 1500 }));
    }
</script>

<div class="sys-root" {@attach mountSystem} {@attach syncMood} {@attach watchNetwork} {@attach cheerFirstReading}>
    <Shelf layout="horizon" page="system" wide compactBottom {onnavigate} {onlook}>
        {#snippet backdrop()}
            <div class={["ember", hot && "on"]} aria-hidden="true"></div>
        {/snippet}

        {#snippet body()}
            <div class="stage">
                <div class={["under", sensors.sheet && "dim"]}>
                    {#if tab === "over"}
                        <Overview
                            {frame}
                            onopen={pick}
                            onopendrive={(d) => handOff(() => openDrive(d.letter))}
                            onallow={() => sensors.ask()}
                        />
                    {:else if tab === "net"}
                        {#if speedView && frame}
                            <SpeedTest last={frame.net.last} onback={back} />
                        {:else}
                            <NetworkPane
                                net={frame?.net ?? null}
                                onspeed={() => (speedView = true)}
                                onsettings={() => handOff(openNetworkSettings)}
                            />
                        {/if}
                    {:else}
                        <Detail {tab} {frame} onallow={() => sensors.ask()} fresh={sensors.fresh} />
                    {/if}
                </div>
                <ConsentSheet />
            </div>
        {/snippet}

        {#snippet bottom()}
            <div class="dock">
                <div class="l">
                    {#if mode === undefined}
                        <Skeleton w={150} h={32} r={999} />
                    {:else if mode}
                        <PowerMode {mode} onpick={pickPower} />
                    {/if}
                </div>
                <Segmented items={TABS} value={tab} label="System view" size="sm" onchange={pick} />
                <div class="r">
                    <Button size={30} aria-label="Open Task Manager" onclick={() => handOff(openTaskManager)}>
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
        opacity: 0;
        transition: opacity 600ms var(--ease-fold);
        border-radius: inherit;
        background: radial-gradient(
            120% 140% at 50% 120%,
            color-mix(in oklab, var(--sys-hot) 15%, transparent),
            transparent 62%
        );
    }

    .ember.on {
        opacity: 1;
    }

    @media (prefers-reduced-motion: reduce) {
        .ember {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .ember {
        transition-duration: 1ms;
    }

    .stage {
        position: relative;
        width: 688px;
        height: 264px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
    }

    .under {
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
        transition:
            opacity 200ms var(--ease-fold),
            filter 200ms var(--ease-fold);
    }

    .under > :global(*) {
        flex: none;
    }

    .under.dim {
        opacity: 0.28;
        filter: blur(2px);
        pointer-events: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .under {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .under {
        transition-duration: 1ms;
    }

    .dock {
        height: 36px;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 12px;
    }

    .l {
        justify-self: start;
    }

    .r {
        justify-self: end;
    }
</style>

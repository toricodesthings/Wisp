<script lang="ts" module>
    export type MusicView = "playing" | "lyrics" | "browse" | "connect";
</script>

<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import MuteButton from "./MuteButton.svelte";
    import OutputPicker from "./OutputPicker.svelte";
    import OutputTrigger from "./OutputTrigger.svelte";
    import Segmented from "./primitives/Segmented.svelte";
    import VolumeSlider from "./primitives/VolumeSlider.svelte";

    import type { IconName } from "./icons.ts";

    type Props = { view: MusicView; linked: boolean; onview: (view: MusicView) => void };
    let { view, linked, onview }: Props = $props();

    const views = $derived<{ id: MusicView; label: string; icon: IconName }[]>([
        { id: "playing", label: "Playing", icon: "disc" },
        { id: "lyrics", label: "Lyrics", icon: "lyrics" },
        linked
            ? { id: "browse", label: "Browse", icon: "library" }
            : { id: "connect", label: "Connect", icon: "spotify" },
    ]);

    let menuOpen = $state(false);
</script>

<div class="dock">
    <div class="dock-l">
        <OutputTrigger bind:open={menuOpen} />
        <OutputPicker open={menuOpen} align="start" onclose={() => (menuOpen = false)} />
    </div>

    <div class="dock-c">
        <Segmented label="Music views" items={views} value={view} onchange={onview} />
    </div>

    <div class="dock-r" onwheel={(e) => sound.wheel(e)}>
        <MuteButton size={36} icon={17} />
        <VolumeSlider width={104} />
        <span class="vol-pct">{sound.percent}%</span>
    </div>
</div>

<style>
    .dock {
        position: relative;
        height: 38px;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 12px;
    }

    .dock-l {
        position: relative;
        display: flex;
        align-items: center;
        justify-self: start;
        min-width: 0;
        max-width: 196px;
    }

    .dock-c {
        display: flex;
        align-items: center;
        justify-self: center;
    }

    .dock-r {
        display: flex;
        align-items: center;
        justify-self: end;
        gap: 8px;
    }

    .vol-pct {
        font: 500 var(--t-xs)/1 var(--font-sans);
        color: var(--ink);
        font-variant-numeric: tabular-nums;
        min-width: 34px;
        text-align: right;
    }
</style>

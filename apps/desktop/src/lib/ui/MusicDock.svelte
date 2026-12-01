<script lang="ts" module>
    export type MusicView = "playing" | "lyrics" | "browse" | "connect";
</script>

<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import Icon from "./Icon.svelte";
    import OutputPicker from "./OutputPicker.svelte";
    import Segmented from "./primitives/Segmented.svelte";
    import VolumeSlider from "./VolumeSlider.svelte";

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
    const active = $derived(sound.activeDevice);
</script>

<div class="dock">
    <div class="dock-l">
        <button
            type="button"
            class="out-pill"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            disabled={sound.devices.length === 0}
            onclick={() => (menuOpen = !menuOpen)}
        >
            <span class="out-orb">
                <Icon name={active?.kind ?? "speaker"} size={13} />
            </span>
            <span class="out-name truncate">{active?.name ?? "System output"}</span>
            <span class="chev"><Icon name="down" size={13} /></span>
        </button>

        <OutputPicker open={menuOpen} align="start" onclose={() => (menuOpen = false)} />
    </div>

    <div class="dock-c">
        <Segmented label="Music views" items={views} value={view} onchange={onview} />
    </div>

    <div class="dock-r" onwheel={(e) => sound.wheel(e)}>
        <button
            type="button"
            class="mute-btn"
            aria-label={sound.muted ? "Unmute" : "Mute"}
            aria-pressed={sound.muted}
            onclick={() => sound.toggleMute()}
        >
            <Icon name={sound.muted ? "muted" : "speaker"} size={17} />
        </button>
        <VolumeSlider compact />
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
        max-width: 100%;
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
        gap: 9px;
    }

    .out-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        height: 34px;
        max-width: 196px;
        padding: 0 11px 0 6px;
        border-radius: 999px;
        background: var(--item);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 8%, transparent);
        color: var(--ink);
        font: 400 12.5px/1 var(--font-sans);
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 140ms var(--ease-fold);
    }

    .out-pill:disabled {
        cursor: default;
        opacity: 0.78;
    }

    @media (hover: hover) {
        .out-pill:not(:disabled):hover {
            background: color-mix(in oklab, var(--item), var(--ink) 8%);
        }
    }

    .out-orb {
        flex: none;
        width: 24px;
        height: 24px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        background: color-mix(in oklab, var(--ink) 8%, transparent);
        color: var(--ink-soft);
    }

    .out-name {
        min-width: 0;
    }

    .chev {
        flex: none;
        color: var(--ink-muted);
        margin-left: -2px;
        display: inline-flex;
    }

    .mute-btn {
        display: inline-grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border-radius: 999px;
        color: var(--ink);
        cursor: pointer;
        transition: background-color 140ms var(--ease-fold);
    }

    @media (hover: hover) {
        .mute-btn:hover {
            background: var(--row-hover);
        }
    }

    .vol-pct {
        font: 500 12.5px/1 var(--font-sans);
        color: var(--ink);
        font-variant-numeric: tabular-nums;
        min-width: 34px;
        text-align: right;
    }

    @media (prefers-color-scheme: light) {
        .out-pill {
            box-shadow: inset 0 1px 0 color-mix(in oklab, white 75%, transparent);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .out-pill,
        .mute-btn {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .out-pill,
    :global(:root[data-calm="true"]) .mute-btn {
        transition-duration: 1ms;
    }
</style>

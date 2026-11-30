<script lang="ts" module>
    export type MusicView = "playing" | "lyrics" | "browse" | "connect";
</script>

<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import Icon from "./Icon.svelte";
    import Menu from "./Menu.svelte";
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

        {#if menuOpen && sound.menuItems.length > 0}
            <Menu
                items={sound.menuItems}
                current={sound.current}
                align="start"
                readonly={sound.switchFailed}
                note={sound.switchFailed ? "Change it in Windows sound settings" : ""}
                onpick={(id) => void sound.pickOutput(id)}
                onclose={() => (menuOpen = false)}
            />
        {/if}
    </div>

    <div class="dock-c">
        <div class="view-pill" role="group" aria-label="Music views">
            {#each views as v (v.id)}
                <button
                    type="button"
                    class={["pill-item", view === v.id && "on"]}
                    aria-pressed={view === v.id}
                    onclick={() => onview(v.id)}
                >
                    <Icon name={v.icon} size={14} />
                    <span>{v.label}</span>
                </button>
            {/each}
        </div>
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
        transition: background-color 140ms ease;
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

    .view-pill {
        display: inline-flex;
        padding: 3px;
        gap: 2px;
        border-radius: 999px;
        background: var(--item);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
    }

    .pill-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 28px;
        padding: 0 13px;
        border-radius: 999px;
        font: 500 12.5px/1 var(--font-display);
        color: var(--ink-muted);
        white-space: nowrap;
        cursor: pointer;
    }

    .pill-item.on {
        color: var(--ink);
        background: color-mix(in oklab, var(--ink) 12%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 10%, transparent);
    }

    .pill-item.on :global(svg) {
        color: var(--accent);
    }

    @media (hover: hover) {
        .pill-item:not(.on):hover {
            color: var(--ink);
        }
    }

    .mute-btn {
        display: inline-grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border-radius: 999px;
        color: var(--ink);
        cursor: pointer;
        transition: background-color 140ms ease;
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

        .pill-item.on {
            background: color-mix(in oklab, white 72%, transparent);
            box-shadow:
                inset 0 1px 0 white,
                0 1px 3px rgb(0 0 0 / 0.08);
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

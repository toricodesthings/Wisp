<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import type { Layout } from "../settings.ts";
    import BottomBar from "./BottomBar.svelte";
    import Icon from "./Icon.svelte";
    import Menu from "./Menu.svelte";

    type Props = { layout: Layout };
    let { layout }: Props = $props();

    let menuOpen = $state(false);
    const active = $derived(sound.activeDevice);
    const pct = $derived(Math.round(sound.volume * 100));
    const menuItems = $derived(sound.devices.map((d) => ({ id: d.id, label: d.name, detail: d.detail, icon: d.kind })));
</script>

<BottomBar {layout}>
    {#snippet left()}
        <button
            type="button"
            class="pill control device"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            disabled={sound.devices.length === 0}
            onclick={() => (menuOpen = !menuOpen)}
        >
            <span class="orb h-8 w-8">
                <Icon name={active?.kind ?? "speaker"} size={16} />
            </span>
            <span class="min-w-0">
                <span class="name truncate">{active?.name ?? "System output"}</span>
                <span class="what">Output</span>
            </span>
            <Icon name="down" size={14} />
        </button>
        {#if menuOpen && menuItems.length > 0}
            <Menu
                items={menuItems}
                current={sound.current}
                align={layout === "horizon" ? "start" : "center"}
                readonly={sound.switchFailed}
                note={sound.switchFailed ? "Change it in Windows sound settings" : ""}
                onpick={(id) => void sound.pickOutput(id)}
                onclose={() => (menuOpen = false)}
            />
        {/if}
    {/snippet}

    {#snippet center()}
        {@const muteSize = layout === "horizon" ? 40 : 46}
        <button
            type="button"
            class="pill control mute-btn"
            style:width="{muteSize}px"
            style:height="{muteSize}px"
            aria-label={sound.muted ? "Unmute" : "Mute"}
            aria-pressed={sound.muted}
            onclick={() => sound.toggleMute()}
        >
            <Icon name={sound.muted ? "muted" : "speaker"} size={layout === "horizon" ? 16 : 18} />
        </button>
    {/snippet}

    {#snippet right()}
        <span class="speaker-icon" aria-hidden="true">
            <Icon name={sound.muted ? "muted" : "speaker"} size={14} />
        </span>
        <input
            type="range"
            min="0"
            max="100"
            value={pct}
            aria-label="Volume"
            aria-valuetext="{pct}%"
            class={["slider", layout === "horizon" ? "w-[120px]" : "w-full"]}
            style:--pct="{pct}%"
            oninput={(e) => sound.setVolume(Number(e.currentTarget.value) / 100)}
        />
        <span class="pct">{pct}%</span>
    {/snippet}
</BottomBar>

<style>
    .device {
        gap: 10px;
        height: 44px;
        padding: 0 14px 0 6px;
        max-width: 100%;
        cursor: pointer;
    }

    .device:disabled {
        cursor: default;
        opacity: 0.7;
    }

    .name {
        display: block;
        text-align: left;
        font: 400 14px/1.2 var(--font-sans);
    }

    .what {
        display: block;
        text-align: left;
        font: 400 11.5px/1.2 var(--font-sans);
        color: var(--ink-muted);
    }

    .mute-btn {
        cursor: pointer;
    }

    .speaker-icon {
        color: var(--ink-soft);
        display: inline-flex;
        align-items: center;
    }

    .slider {
        appearance: none;
        height: 3px;
        border-radius: 3px;
        background: linear-gradient(
            to right,
            var(--ink-soft) 0%,
            var(--ink-soft) var(--pct),
            var(--track) var(--pct),
            var(--track) 100%
        );
        cursor: pointer;
    }

    .slider::-webkit-slider-thumb {
        appearance: none;
        width: 12px;
        height: 12px;
        border-radius: 999px;
        background: var(--ink);
        box-shadow: 0 1px 4px rgb(0 0 0 / 0.4);
    }

    .pct {
        text-align: right;
    }
</style>

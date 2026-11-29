<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import type { Layout } from "../settings.ts";
    import BottomBar from "./BottomBar.svelte";
    import Icon from "./Icon.svelte";
    import Button from "./primitives/Button.svelte";
    import Menu from "./Menu.svelte";
    import VolumeSlider from "./VolumeSlider.svelte";

    type Props = { layout: Layout };
    let { layout }: Props = $props();

    let menuOpen = $state(false);
    const active = $derived(sound.activeDevice);
</script>

<BottomBar {layout}>
    {#snippet left()}
        <Button
            size="lg"
            class="max-w-full"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            disabled={sound.devices.length === 0}
            onclick={() => (menuOpen = !menuOpen)}
        >
            <span class="orb size-8">
                <Icon name={active?.kind ?? "speaker"} size={16} />
            </span>
            <span class="min-w-0">
                <span class="name truncate">{active?.name ?? "System output"}</span>
                <span class="what">Output</span>
            </span>
            <Icon name="down" size={14} />
        </Button>
        {#if menuOpen && sound.menuItems.length > 0}
            <Menu
                items={sound.menuItems}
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
        <Button
            size={muteSize}
            aria-label={sound.muted ? "Unmute" : "Mute"}
            aria-pressed={sound.muted}
            onclick={() => sound.toggleMute()}
        >
            <Icon name={sound.muted ? "muted" : "speaker"} size={layout === "horizon" ? 16 : 18} />
        </Button>
    {/snippet}

    {#snippet right()}
        <span class="speaker-icon" aria-hidden="true">
            <Icon name={sound.muted ? "muted" : "speaker"} size={14} />
        </span>
        <VolumeSlider {layout} />
        <span class="pct">{sound.percent}%</span>
    {/snippet}
</BottomBar>

<style>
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

    .speaker-icon {
        color: var(--ink-soft);
        display: inline-flex;
        align-items: center;
    }

    .pct {
        text-align: right;
    }
</style>

<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import Icon from "./Icon.svelte";
    import Button from "./primitives/Button.svelte";

    type Props = { open: boolean; el?: HTMLElement | null };
    let { open = $bindable(), el = $bindable(null) }: Props = $props();
    const active = $derived(sound.activeDevice);

    function hold(node: HTMLElement) {
        el = node;
        return () => (el = null);
    }
</script>

<Button
    size="sm"
    class="max-w-full min-w-0"
    selected={open}
    aria-label="Sound output: {active?.name ?? 'System output'}"
    aria-haspopup="menu"
    aria-expanded={open}
    disabled={sound.devices.length === 0}
    onclick={() => (open = !open)}
    {@attach hold}
>
    <span class="orb size-7 flex-none"><Icon name={active?.kind ?? "speaker"} size={16} /></span>
    <span class="name truncate">{active?.name ?? "System output"}</span>
    <Icon name="down" size={14} />
</Button>

<style>
    .name {
        min-width: 0;
        color: var(--ink);
    }
</style>

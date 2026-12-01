<script lang="ts">
    import { POWER_MODES, type PowerModeId } from "../../modules/system.ts";
    import Icon from "../Icon.svelte";
    import Menu from "../Menu.svelte";
    import Button from "../primitives/Button.svelte";

    type Props = { mode: PowerModeId; onpick: (id: PowerModeId) => void };
    let { mode, onpick }: Props = $props();
    let open = $state(false);
    const current = $derived(POWER_MODES.find((m) => m.id === mode)!);
</script>

<span class="power">
    <Button
        size="sm"
        selected={open}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Power mode, {current.label}"
        onclick={() => (open = !open)}
    >
        <span class="bolt"><Icon name="bolt" size={14} /></span>
        <span>{current.label}</span>
        <Icon name="down" size={13} />
    </Button>
    {#if open}
        <Menu
            items={POWER_MODES.map((m) => ({ id: m.id, label: m.label, detail: m.detail }))}
            current={mode}
            onpick={(id) => onpick(id as PowerModeId)}
            onclose={() => (open = false)}
        />
    {/if}
</span>

<style>
    .power {
        position: relative;
    }

    .bolt {
        display: inline-flex;
        color: var(--accent);
    }
</style>

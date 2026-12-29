<script lang="ts">
    import { sound } from "../modules/sound.svelte.ts";
    import Icon from "./Icon.svelte";
    import Button from "./primitives/Button.svelte";

    type Props = { size: number; icon: number; variant?: "control" | "ghost" };
    let { size, icon, variant = "ghost" }: Props = $props();
</script>

<Button
    {variant}
    {size}
    aria-label={sound.muted ? "Unmute" : "Mute"}
    aria-pressed={sound.muted}
    onclick={() => sound.toggleMute()}
>
    <Icon name={sound.muted ? "muted" : "speaker"} size={icon} />
</Button>

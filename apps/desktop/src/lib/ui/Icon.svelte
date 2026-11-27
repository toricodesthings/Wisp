<script lang="ts">
    import { ICONS, type IconName } from "./icons.ts";

    type Props = { name: IconName; size?: number; class?: string };
    let { name, size = 18, class: className = "" }: Props = $props();
</script>

<svg class={["icon", className]} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {@html ICONS[name]}
</svg>

<style>
    .icon {
        display: block;
        flex: none;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
    }
</style>

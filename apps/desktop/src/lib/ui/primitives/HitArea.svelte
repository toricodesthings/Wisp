<script lang="ts">
    import type { HTMLButtonAttributes } from "svelte/elements";

    type Props = HTMLButtonAttributes & { "aria-label": string | undefined };
    let { class: cls, ...rest }: Props = $props();
</script>

<button type="button" {...rest} class={["hit-area", cls]}></button>

<style>
    .hit-area {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        cursor: pointer;
    }
</style>

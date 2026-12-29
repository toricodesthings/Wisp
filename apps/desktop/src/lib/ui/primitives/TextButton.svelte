<script lang="ts">
    import type { HTMLButtonAttributes } from "svelte/elements";

    let { children, class: cls, ...rest }: HTMLButtonAttributes = $props();
</script>

<button type="button" {...rest} class={["text-button", cls]}>{@render children?.()}</button>

<style>
    .text-button {
        color: var(--accent);
        font-weight: var(--text-button-weight, 500);
        cursor: pointer;
    }
</style>

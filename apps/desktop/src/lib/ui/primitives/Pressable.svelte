<script lang="ts">
    import type { HTMLButtonAttributes } from "svelte/elements";

    // Unstyled on purpose: the caller styles it through `:global(.pressable.<name>)`.
    type Props = HTMLButtonAttributes & { element?: HTMLButtonElement | null };
    let { element = $bindable(), children, class: cls, ...rest }: Props = $props();
</script>

<button bind:this={element} type="button" {...rest} class={["pressable", cls]}>{@render children?.()}</button>

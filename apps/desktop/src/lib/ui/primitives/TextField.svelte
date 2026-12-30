<script lang="ts">
    import type { HTMLInputAttributes } from "svelte/elements";

    // Unstyled on purpose: the caller styles it through `:global(.text-field.<name>)`.
    type Props = Omit<HTMLInputAttributes, "value" | "class"> & { value?: string; class?: string };
    let { value = $bindable(""), class: cls, ...rest }: Props = $props();
</script>

<input {...rest} bind:value class={["text-field", cls]} />

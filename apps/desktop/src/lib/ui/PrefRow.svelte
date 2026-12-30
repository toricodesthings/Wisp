<script lang="ts">
    import Pressable from "./primitives/Pressable.svelte";
    import type { Snippet } from "svelte";

    type Props = {
        title: string;
        subtitle?: string;
        checked?: boolean;
        ontoggle?: () => void;
        onclick?: () => void;
        leading?: Snippet;
        children?: Snippet;
    };
    let { title, subtitle, checked = false, ontoggle, onclick, leading, children }: Props = $props();
</script>

{#snippet body()}
    {@render leading?.()}
    <div class={["min-w-0", leading && "flex-1"]}>
        <div class="t">{title}</div>
        {#if subtitle}
            <div class="s">{subtitle}</div>
        {/if}
    </div>
    {@render children?.()}
    {#if ontoggle}
        <Pressable
            class="toggle cursor-pointer"
            role="switch"
            aria-label={title}
            aria-checked={checked}
            onclick={ontoggle}
        ></Pressable>
    {/if}
{/snippet}

{#if onclick}
    <Pressable class="row pref-row clickable" {onclick}>
        {@render body()}
    </Pressable>
{:else}
    <div class="row pref-row">
        {@render body()}
    </div>
{/if}

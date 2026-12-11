<script lang="ts">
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
    <div class="min-w-0" class:flex-1={Boolean(leading)}>
        <div class="t">{title}</div>
        {#if subtitle}
            <div class="s">{subtitle}</div>
        {/if}
    </div>
    {@render children?.()}
    {#if ontoggle}
        <button
            type="button"
            class="toggle cursor-pointer"
            role="switch"
            aria-label={title}
            aria-checked={checked}
            onclick={ontoggle}
        ></button>
    {/if}
{/snippet}

{#if onclick}
    <button type="button" class="row pref-row clickable" {onclick}>
        {@render body()}
    </button>
{:else}
    <div class="row pref-row">
        {@render body()}
    </div>
{/if}

<script lang="ts">
    import type { Snippet } from "svelte";

    type Props = { title: string; subtitle?: string; checked?: boolean; ontoggle?: () => void; children?: Snippet };
    let { title, subtitle, checked = false, ontoggle, children }: Props = $props();
</script>

<div class="row pref-row">
    <div class="min-w-0">
        <div class="t">{title}</div>
        {#if subtitle}
            <div class="s">{subtitle}</div>
        {/if}
    </div>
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
    {@render children?.()}
</div>

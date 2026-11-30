<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import type { MarketKind } from "../../modules/finance.ts";
    import { logoFor } from "../../modules/financeLogos.ts";

    type Props = {
        symbol: string;
        market?: MarketKind;
        size?: 18 | 22 | 24 | 26 | 30;
    };
    let { symbol, size = 24 }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const resolved = $derived(logoFor(symbol, light.current ? "day" : "dark"));
    const inner = $derived(Math.round(size * 0.72));
    const monoSize = $derived(Math.round(size * 0.36));
</script>

<span
    class="asset-badge"
    style:width="{size}px"
    style:height="{size}px"
    style:--badge-tone={resolved.tone}
    style:--badge-ink={resolved.ink}
    aria-hidden="true"
>
    {#if resolved.svg}
        <svg width={inner} height={inner} viewBox="0 0 24 24">
            <!-- eslint-disable-next-line svelte/no-at-html-tags -->
            {@html resolved.svg}
        </svg>
    {:else}
        <span class="mono" style:font-size="{monoSize}px">{resolved.monogram}</span>
    {/if}
</span>

<style>
    .asset-badge {
        display: inline-grid;
        place-items: center;
        flex: none;
        border-radius: 999px;
        background: color-mix(in oklab, var(--badge-tone, var(--accent)) 13%, var(--fin-card-hi));
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, white 16%, transparent),
            inset 0 0 0 1px color-mix(in oklab, var(--badge-tone, var(--accent)) 26%, transparent);
        color: var(--badge-ink, var(--accent));
    }

    @media (prefers-color-scheme: light) {
        .asset-badge {
            background: color-mix(
                in oklab,
                var(--badge-tone, var(--accent)) 11%,
                color-mix(in oklab, white 78%, transparent)
            );
            box-shadow:
                inset 0 1px 0 white,
                inset 0 0 0 1px color-mix(in oklab, var(--badge-tone, var(--accent)) 20%, transparent);
        }
    }

    .asset-badge svg {
        display: block;
    }

    .mono {
        font-family: var(--font-display);
        font-weight: 650;
        line-height: 1;
        letter-spacing: -0.02em;
    }
</style>

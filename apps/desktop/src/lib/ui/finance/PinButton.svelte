<script lang="ts">
    import type { HTMLButtonAttributes } from "svelte/elements";
    import Icon from "../Icon.svelte";
    import Button from "../primitives/Button.svelte";

    type Props = HTMLButtonAttributes & {
        symbol: string;
        pinned: boolean;
        size: "chip" | number;
        iconSize: number;
    };
    let { symbol, pinned, size, iconSize, ...rest }: Props = $props();
</script>

<Button
    {...rest}
    {size}
    selected={pinned}
    aria-pressed={pinned}
    aria-label={pinned ? `Unpin ${symbol}` : `Pin ${symbol}`}
>
    <Icon name={pinned ? "pinFill" : "pinLine"} size={iconSize} />
    {#if size === "chip" && !pinned}<span>Pin</span>{/if}
</Button>

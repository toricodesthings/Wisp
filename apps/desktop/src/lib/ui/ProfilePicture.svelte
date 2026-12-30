<script lang="ts">
    import Icon from "./Icon.svelte";

    /** `iconSize` is the room it takes in a row: a larger picture overlaps it, so neighbours stay put. */
    type Props = { src: string; size: number; iconSize: number };
    let { src, size, iconSize }: Props = $props();

    let broken = $state<string | null>(null);
</script>

{#if src && src !== broken}
    <img
        {src}
        alt=""
        referrerpolicy="no-referrer"
        width={size}
        height={size}
        style:margin="{Math.min(0, (iconSize - size) / 2)}px"
        onerror={() => (broken = src)}
    />
{:else}
    <Icon name="user" size={iconSize} />
{/if}

<style>
    img {
        display: block;
        flex: none;
        border-radius: 50%;
        object-fit: cover;
    }
</style>

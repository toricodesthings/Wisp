<script lang="ts">
    import Icon from "./Icon.svelte";

    type Props = { icon: string | null; size: number };
    let { icon, size }: Props = $props();
</script>

<span class="app-icon" style:width="{size}px" style:height="{size}px">
    {#if icon}
        <img src={icon} alt="" />
    {:else}
        <Icon name="bell" size={Math.round(size * 0.6)} />
    {/if}
</span>

<style>
    .app-icon {
        display: grid;
        place-items: center;
        flex: none;
        overflow: hidden;
        border-radius: 999px;
        background: var(--item);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
        color: var(--ink);
    }

    img {
        width: 68%;
        height: 68%;
        object-fit: contain;
    }
</style>

<script lang="ts">
    import type { Banner } from "../modules/notices.ts";
    import AppIcon from "../ui/AppIcon.svelte";
    import Pressable from "../ui/primitives/Pressable.svelte";

    type Props = { banner: Banner; onopen: () => void };
    let { banner, onopen }: Props = $props();
</script>

<Pressable class="arrival float settle" onclick={onopen}>
    <AppIcon icon={banner.notice.icon} size={40} />
    <span class="who"><b>{banner.notice.title}</b><span>{banner.notice.app}</span></span>
</Pressable>

<style>
    :global(.pressable.arrival) {
        position: absolute;
        top: 64px;
        right: 16px;
        z-index: var(--layer-menu);
        display: flex;
        align-items: center;
        gap: 12px;
        max-width: 280px;
        padding: 8px 16px 8px 8px;
        border-radius: var(--r-card);
        corner-shape: superellipse(1.3);
        text-align: left;
        cursor: pointer;
    }

    .who {
        display: grid;
        gap: 4px;
        min-width: 0;
        font-size: var(--t-xs);
        line-height: 1.35;
        color: var(--ink-muted);
    }

    b {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font: 550 var(--t-sm)/1.43 var(--font-display);
        color: var(--ink);
    }
</style>

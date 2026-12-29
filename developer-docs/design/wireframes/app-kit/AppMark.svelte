<script lang="ts">
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import type { Notice } from "./notices.ts";
    let { notice, size = 28, glyph = Math.round(size * 0.62) }: { notice: Notice; size?: number; glyph?: number } = $props();
</script>

<span class="mark" style:width="{size}px" style:height="{size}px" style:background={notice.hue}>
    <Icon name={notice.icon} size={glyph} />
</span>

<style>
    .mark {
        display: grid;
        place-items: center;
        flex: none;
        border-radius: 9px;
        corner-shape: superellipse(1.3);
        color: white;
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 28%, transparent);
    }
</style>

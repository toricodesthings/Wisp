<script lang="ts">
    import { GLYPHS, type GlyphName } from "./glyphs.ts";

    type Props = { name: GlyphName; size?: number };
    let { name, size = 20 }: Props = $props();

    const uid = $props.id();
</script>

<svg class="wx" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {@html GLYPHS[name].replaceAll("{i}", `wx${uid}`)}
</svg>

<style>
    .wx {
        display: block;
        flex: none;
        stroke-linecap: round;
        stroke-linejoin: round;
    }
</style>

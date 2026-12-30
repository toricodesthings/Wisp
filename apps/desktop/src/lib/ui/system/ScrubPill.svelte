<script lang="ts">
    type Props = { x: number; y: number; w: number; min: number; max: number; text: string };
    let { x, y, w, min, max, text }: Props = $props();
    const left = $derived(Math.max(min, Math.min(max - w, x - w / 2)));
</script>

<g class="pill">
    <rect x={left} {y} width={w} height="19" rx="9.5" />
    <text x={left + w / 2} y={y + 12.5} text-anchor="middle">{text}</text>
</g>

<style>
    rect {
        fill: var(--glass-fallback);
        stroke: var(--accent);
        stroke-opacity: 0.38;
    }

    text {
        font: 500 var(--t-micro) var(--font-sans);
        font-variant-numeric: tabular-nums;
        fill: var(--ink);
        pointer-events: none;
    }
</style>

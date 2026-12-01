<script lang="ts">
    import type { Snippet } from "svelte";
    import { ring } from "../../modules/system.ts";

    type Props = { pct: number; size: number; stroke: number; dim?: boolean; children: Snippet };
    let { pct, size, stroke, dim = false, children }: Props = $props();
    const g = $derived(ring(pct, size, stroke));
</script>

<div class="dial" style:width="{size}px" style:height="{size}px">
    <svg class={["arc", dim && "dim"]} width={size} height={size} viewBox="0 0 {size} {size}" aria-hidden="true">
        <g transform="rotate(135 {g.c} {g.c})" fill="none" stroke-width={stroke} stroke-linecap="round">
            <circle cx={g.c} cy={g.c} r={g.r} stroke="var(--track)" stroke-dasharray="{g.arc} {g.full}" />
            <circle
                cx={g.c}
                cy={g.c}
                r={g.r}
                stroke="var(--accent)"
                stroke-dasharray="{(g.arc * pct) / 100} {g.full}"
            />
        </g>
        <circle
            cx={g.knob[0]}
            cy={g.knob[1]}
            r={stroke / 2 + 1.5}
            fill="var(--accent)"
            stroke="var(--glass-fallback)"
            stroke-width="2"
        />
    </svg>
    <div class="face">{@render children()}</div>
</div>

<style>
    .dial {
        position: relative;
        flex: none;
    }

    .arc {
        position: absolute;
        inset: 0;
    }

    .arc.dim {
        opacity: 0.55;
    }

    .face {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
    }
</style>

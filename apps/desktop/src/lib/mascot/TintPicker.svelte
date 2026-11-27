<script lang="ts">
    import { NEUTRAL, render, TINTS, type Mode, type TintName } from "./rig.ts";

    type Props = { value: TintName; mode: Mode; onpick: (tint: TintName) => void };
    let { value, mode, onpick }: Props = $props();

    const names = Object.keys(TINTS) as TintName[];
    const eyes = $derived(
        names.map((name) => ({
            name,
            label: TINTS[name].label,
            glow: TINTS[name][mode].glow,
            svg: render(NEUTRAL, { tint: name, mode, id: `tint-${name}`, ambient: "none" }),
        })),
    );

    function onkeydown(e: KeyboardEvent) {
        const step =
            e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const next = names[(names.indexOf(value) + step + names.length) % names.length];
        onpick(next);
        (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-tint="${next}"]`)?.focus();
    }
</script>

<div class="tints" role="radiogroup" aria-label="Eye colour" tabindex="-1" {onkeydown}>
    {#each eyes as eye (eye.name)}
        <button
            type="button"
            role="radio"
            class="tint"
            data-tint={eye.name}
            aria-checked={value === eye.name}
            aria-label={eye.label}
            tabindex={value === eye.name ? 0 : -1}
            style:--glow={eye.glow}
            onclick={() => onpick(eye.name)}
        >
            <span class="eyes" aria-hidden="true">{@html eye.svg}</span>
        </button>
    {/each}
</div>

<style>
    .tints {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 8px;
        padding: 4px 14px 10px;
    }

    .tint {
        position: relative;
        display: grid;
        place-items: center;
        height: 46px;
        border-radius: 16px;
        corner-shape: superellipse(1.3);
        background: var(--item);
        cursor: pointer;
        transition:
            scale 200ms var(--ease-unfold),
            box-shadow 200ms ease,
            background-color 200ms ease;
    }

    .tint:hover {
        background: color-mix(in oklab, var(--glow) 10%, var(--item));
    }

    .tint:active {
        scale: 0.97;
    }

    .tint[aria-checked="true"] {
        background: color-mix(in oklab, var(--glow) 14%, var(--item));
        box-shadow:
            inset 0 0 0 1.5px color-mix(in oklab, var(--glow) 70%, transparent),
            0 0 18px -6px color-mix(in oklab, var(--glow) 60%, transparent);
    }

    .eyes {
        width: 68px;
        pointer-events: none;
    }

    .eyes :global(svg) {
        display: block;
        width: 100%;
        height: auto;
    }

    @media (prefers-reduced-motion: reduce) {
        .tint {
            transition-duration: 1ms;
        }
    }
</style>

<script lang="ts">
    import Pressable from "../ui/primitives/Pressable.svelte";
    import { arrowStep } from "../ui/primitives/arrows.ts";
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
        const next = arrowStep(e, names, value);
        if (!next) return;
        onpick(next);
        (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-tint="${next}"]`)?.focus();
    }
</script>

<div class="tints" role="radiogroup" aria-label="Eye colour" tabindex="-1" {onkeydown}>
    {#each eyes as eye (eye.name)}
        <Pressable
            role="radio"
            class="tint"
            data-tint={eye.name}
            aria-checked={value === eye.name}
            aria-label={eye.label}
            tabindex={value === eye.name ? 0 : -1}
            style="--glow:{eye.glow}"
            onclick={() => onpick(eye.name)}
        >
            <span class="eyes" aria-hidden="true">{@html eye.svg}</span>
        </Pressable>
    {/each}
</div>

<style>
    .tints {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 8px;
        padding: 4px 12px 12px;
    }

    :global(.pressable.tint) {
        position: relative;
        display: grid;
        place-items: center;
        height: 46px;
        border-radius: var(--r-row);
        corner-shape: superellipse(1.3);
        background: var(--item);
        cursor: pointer;
        transition:
            scale 200ms var(--ease-unfold),
            box-shadow 200ms var(--ease-fold),
            background-color 200ms var(--ease-fold);
    }

    :global(.pressable.tint:hover) {
        background: color-mix(in oklab, var(--glow) 10%, var(--item));
    }

    :global(.pressable.tint:active) {
        scale: 0.97;
    }

    :global(.pressable.tint[aria-checked="true"]) {
        background: color-mix(in oklab, var(--glow) 14%, var(--item));
        box-shadow:
            inset 0 0 0 1.5px color-mix(in oklab, var(--glow) 70%, transparent),
            0 0 18px -6px color-mix(in oklab, var(--glow) 60%, transparent);
    }

    .eyes {
        width: 100%;
        max-width: 68px;
        pointer-events: none;
    }

    .eyes :global(svg) {
        display: block;
        width: 100%;
        height: auto;
    }

    @media (prefers-reduced-motion: reduce) {
        :global(.pressable.tint) {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) :global(.pressable.tint) {
        transition: var(--still);
    }
</style>

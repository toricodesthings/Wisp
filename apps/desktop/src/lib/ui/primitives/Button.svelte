<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLButtonAttributes } from "svelte/elements";

    type Props = HTMLButtonAttributes & {
        variant?: "control" | "lit" | "ghost";
        /** A number makes a round button of that diameter. */
        size?: "chip" | "sm" | "md" | "lg" | number;
        shape?: "pill" | "squircle";
        selected?: boolean;
        pressed?: boolean;
        children: Snippet;
    };
    let {
        variant = "control",
        size,
        shape = "pill",
        selected = false,
        pressed,
        class: cls,
        style,
        children,
        ...rest
    }: Props = $props();
</script>

<button
    type="button"
    {...rest}
    aria-pressed={pressed !== undefined ? pressed : rest["aria-pressed"]}
    class={[
        "btn",
        variant,
        typeof size === "number" ? "round" : size,
        shape === "squircle" && "squircle",
        selected && "selected",
        pressed && "pressed",
        cls,
    ]}
    style={typeof size === "number" ? `width:${size}px;height:${size}px;${style ?? ""}` : style}
>
    {@render children()}
</button>

<style>
    .btn {
        --py: 0.5em;
        --px: calc(var(--py) + (1lh - 1cap) / 2);
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        gap: var(--px);
        padding: var(--py) var(--px);
        border-radius: 999px;
        font: 520 var(--t-sm)/1 var(--font-display);
        letter-spacing: 0.005em;
        white-space: nowrap;
        cursor: pointer;
        transition:
            background-color 160ms var(--ease-fold),
            color 160ms var(--ease-fold),
            box-shadow 160ms var(--ease-fold),
            scale 160ms var(--ease-fold),
            filter 160ms var(--ease-fold);
    }

    .btn > :global(svg),
    .btn > :global(.icon) {
        height: 1lh;
        width: auto;
        aspect-ratio: 1;
        margin-inline: calc(var(--py) - var(--px));
    }

    .squircle {
        border-radius: var(--btn-radius, 12px);
        corner-shape: superellipse(1.3);
    }

    .control {
        background-color: var(--item);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 8%, transparent);
        color: var(--ink);
    }

    .lit {
        color: var(--accent-ink);
        font-weight: 560;
        background: linear-gradient(
            180deg,
            color-mix(in oklab, var(--accent), white 16%),
            var(--accent) 58%,
            color-mix(in oklab, var(--accent), black 6%)
        );
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, white 40%, transparent),
            inset 0 -1px 0 color-mix(in oklab, black 12%, transparent),
            0 8px 20px -8px color-mix(in oklab, var(--accent) 70%, transparent);
    }

    .ghost {
        position: relative;
        color: var(--ink-soft);
    }

    .ghost::after {
        content: "";
        position: absolute;
        bottom: -1px;
        width: 4px;
        height: 4px;
        border-radius: 999px;
        background: var(--accent);
        opacity: 0;
        scale: 0.5;
        transition:
            opacity 160ms var(--ease-fold),
            scale 160ms var(--ease-fold);
    }

    .ghost[aria-pressed="true"]:not(.pressed) {
        color: var(--accent);
    }

    .ghost[aria-pressed="true"]:not(.pressed)::after {
        opacity: 1;
        scale: 1;
    }

    .btn.pressed {
        color: var(--ink);
        background-color: color-mix(in oklab, var(--ink) 12%, transparent);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 10%, transparent);
    }

    @media (hover: hover) {
        .ghost:not(:disabled):hover {
            color: var(--ink);
            background-color: var(--row-hover);
        }

        .ghost[aria-pressed="true"]:not(:disabled):hover {
            color: var(--accent);
        }

        .control:not(:disabled):hover {
            background-color: color-mix(in oklab, var(--item), var(--ink) 8%);
        }

        .lit:not(:disabled):hover {
            filter: brightness(1.07);
        }
    }

    .btn:disabled {
        cursor: default;
    }

    .lit:disabled {
        opacity: 0.4;
    }

    .control:disabled {
        background-color: color-mix(in oklab, var(--item) 50%, transparent);
        box-shadow: none;
        color: color-mix(in oklab, var(--ink-muted) 62%, transparent);
        opacity: 1;
    }

    .chip {
        height: 28px;
        --py: calc((28px - 1lh) / 2);
        font: 500 var(--t-xs)/1 var(--font-sans);
        letter-spacing: 0.01em;
    }

    .sm {
        height: 36px;
        --py: calc((36px - 1lh) / 2);
        font: 520 var(--t-sm)/1 var(--font-display);
        letter-spacing: 0.005em;
    }

    .md {
        height: 40px;
        --py: calc((40px - 1lh) / 2);
        font: 520 var(--t-md)/1 var(--font-display);
        letter-spacing: 0.005em;
    }

    .lg {
        height: 44px;
        --py: calc((44px - 1lh) / 2);
        font: 520 var(--t-md)/1 var(--font-display);
        letter-spacing: 0.005em;
    }

    .sm:has(> :global(.orb:first-child)) {
        padding-inline-start: 4px;
        gap: 8px;
    }

    .md:has(> :global(.orb:first-child)),
    .lg:has(> :global(.orb:first-child)) {
        padding-inline-start: 6px;
        gap: 8px;
    }

    .round {
        padding: 0;
        gap: 0;
        font-size: var(--t-xs);
    }

    .round > :global(svg),
    .round > :global(.icon) {
        height: auto;
        margin-inline: 0;
    }

    .selected {
        background-color: color-mix(in oklab, var(--accent) 16%, var(--item));
        color: var(--accent);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 32%, transparent);
    }

    @media (prefers-reduced-motion: reduce) {
        .btn,
        .ghost::after {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .btn,
    :global(:root[data-calm="true"]) .ghost::after {
        transition-duration: 1ms;
    }
</style>

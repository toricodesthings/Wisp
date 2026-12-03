<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLButtonAttributes } from "svelte/elements";

    type Props = HTMLButtonAttributes & {
        variant?: "control" | "lit" | "ghost";
        /** A number makes a round button of that diameter. */
        size?: "chip" | "sm" | "md" | "lg" | number;
        selected?: boolean;
        pressed?: boolean;
        children: Snippet;
    };
    let {
        variant = "control",
        size,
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
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        gap: 8px;
        border-radius: 999px;
        font: 500 14px var(--font-display);
        white-space: nowrap;
        cursor: pointer;
        transition:
            background-color 160ms var(--ease-fold),
            color 160ms var(--ease-fold),
            box-shadow 160ms var(--ease-fold),
            scale 160ms var(--ease-fold),
            filter 160ms var(--ease-fold);
    }

    .control {
        background-color: var(--item);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 8%, transparent);
        color: var(--ink);
    }

    .lit {
        color: var(--accent-ink);
        background: linear-gradient(
            180deg,
            color-mix(in oklab, var(--accent), white 16%),
            var(--accent) 58%,
            color-mix(in oklab, var(--accent), black 6%)
        );
        box-shadow:
            inset 0 1px 0 rgb(255 255 255 / 0.4),
            inset 0 -1px 0 rgb(0 0 0 / 0.12),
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
        height: 26px;
        padding: 0 10px;
        font-size: 12px;
    }

    .sm,
    .md,
    .lg {
        padding: 0 14px;
    }

    .sm {
        height: 30px;
    }

    .md {
        height: 40px;
    }

    .lg {
        height: 44px;
    }

    /* A leading glyph already carries visual weight, so the far side gets the extra room. */
    .md:has(> :global(.icon:first-child)) {
        padding-right: 18px;
    }

    .lg:has(> :global(.orb:first-child)) {
        gap: 10px;
        padding-left: 6px;
    }

    .round {
        font-size: 13px;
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

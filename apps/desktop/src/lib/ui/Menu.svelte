<script lang="ts">
    import type { Snippet } from "svelte";
    import { cubicOut } from "svelte/easing";
    import Icon from "./Icon.svelte";
    import { fitMenu } from "./menuFit.ts";
    import type { IconName } from "./icons.ts";

    export type MenuItem = { id: string; label: string; detail?: string; icon?: IconName; divider?: boolean };
    type Props = {
        items: MenuItem[];
        current: string;
        onpick: (id: string) => void;
        onclose: () => void;
        align?: "start" | "center" | "end";
        readonly?: boolean;
        note?: string;
        header?: Snippet;
        trigger?: HTMLElement | null;
        below?: boolean;
    };
    let {
        items,
        current,
        onpick,
        onclose,
        align = "start",
        readonly = false,
        note = "",
        header,
        trigger = null,
        below = false,
    }: Props = $props();

    const calm = () =>
        matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.calm === "true";
    // Close runs here because CSS can't animate an element Svelte is removing.
    const fold = (_node: Element) => ({
        duration: calm() ? 0 : 140,
        easing: cubicOut,
        css: (t: number) => `opacity: ${t}; scale: ${0.97 + 0.03 * t}`,
    });

    // Picks the roomier side and caps height to the nearest clipping ancestor once, on open.
    function fit(el: HTMLDivElement) {
        let clip: HTMLElement = document.documentElement;
        for (let p = el.parentElement; p; p = p.parentElement) {
            if (getComputedStyle(p).overflow !== "visible") {
                clip = p;
                break;
            }
        }
        const anchor = el.parentElement ?? el;
        const r = fitMenu({
            trigger: anchor.getBoundingClientRect(),
            clip: clip.getBoundingClientRect(),
            natural: { width: el.offsetWidth, height: el.offsetHeight },
            prefer: below ? "below" : "above",
            align,
            gap: below ? 8 : 10,
            inset: 8,
        });
        el.dataset.side = r.side;
        el.style.setProperty("--menu-max", `${r.maxHeight}px`);
        el.style.setProperty("--menu-shift", `${r.shift}px`);
        el.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: "nearest" });
    }

    // Dismisses on outside pointer and Escape, and moves focus between items with the arrow keys.
    function dismiss(el: HTMLDivElement) {
        const triggerEl = trigger ?? el.parentElement?.querySelector<HTMLElement>('[aria-haspopup="menu"]');
        const onPointer = (e: PointerEvent) => {
            const target = e.target as Node;
            if (!el.contains(target) && !triggerEl?.contains(target)) onclose();
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.stopPropagation();
                onclose();
                return;
            }
            const buttons = [...el.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
            if (!buttons.length) return;
            const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
            if (e.key === "ArrowDown") {
                e.preventDefault();
                buttons[(index + 1) % buttons.length].focus();
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                buttons[(index - 1 + buttons.length) % buttons.length].focus();
            } else if (e.key === "Home") {
                e.preventDefault();
                buttons[0].focus();
            } else if (e.key === "End") {
                e.preventDefault();
                buttons[buttons.length - 1].focus();
            }
        };
        addEventListener("pointerdown", onPointer, true);
        addEventListener("keydown", onKey, true);
        return () => {
            removeEventListener("pointerdown", onPointer, true);
            removeEventListener("keydown", onKey, true);
        };
    }
</script>

<div
    class={["menu", align]}
    data-side={below ? "below" : "above"}
    role="menu"
    {@attach dismiss}
    {@attach fit}
    out:fold|global
>
    {#if header}
        <div class="menu-header">
            {@render header()}
        </div>
        {#if items.length > 0 || note}
            <hr class="menu-rule" />
        {/if}
    {/if}
    <div class="menu-list">
        {#each items as item (item.id)}
            {@const active = item.id === current}
            {#if item.divider}
                <hr class="menu-rule" />
            {/if}
            <button
                type="button"
                class={["row menu-item", active && "on"]}
                role="menuitemradio"
                aria-checked={active}
                disabled={readonly}
                onclick={() => {
                    if (readonly) return;
                    onpick(item.id);
                    onclose();
                }}
            >
                {#if item.icon}
                    <Icon name={item.icon} size={16} />
                {/if}
                <div class="min-w-0 flex-1">
                    <div class="truncate">{item.label}</div>
                    {#if item.detail}
                        <div class="detail truncate">{item.detail}</div>
                    {/if}
                </div>
                {#if active}
                    <span class="check"><Icon name="check" size={16} /></span>
                {/if}
            </button>
        {/each}
    </div>
    {#if note}
        <div class="note">{note}</div>
    {/if}
</div>

<style>
    .menu {
        position: absolute;
        bottom: calc(100% + 10px);
        z-index: var(--layer-menu);
        display: flex;
        flex-direction: column;
        width: 236px;
        max-height: var(--menu-max, none);
        padding: 4px;
        border-radius: 14px;
        corner-shape: superellipse(1.3);
        background: var(--surface-menu);
        -webkit-backdrop-filter: blur(20px) saturate(1.4);
        backdrop-filter: blur(20px) saturate(1.4);
        box-shadow:
            inset 0 1px 0 var(--glass-rim),
            inset 0 0 0 1px var(--glass-edge),
            0 18px 40px -16px rgb(0 0 0 / 0.7);
        text-align: left;
    }

    .menu[data-side="below"] {
        top: calc(100% + 8px);
        bottom: auto;
    }

    .menu-list {
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
    }

    .menu {
        transition:
            opacity 160ms ease-out,
            scale 360ms var(--ease-unfold);
        transform-origin: bottom left;
        translate: var(--menu-shift, 0px) 0;

        @starting-style {
            opacity: 0;
            scale: 0.96;
        }
    }

    .menu[data-side="below"] {
        transform-origin: top left;
    }

    .menu.end {
        transform-origin: bottom right;
    }

    .menu.end[data-side="below"] {
        transform-origin: top right;
    }

    .menu.center {
        transform-origin: bottom center;
    }

    .menu.center[data-side="below"] {
        transform-origin: top center;
    }

    @media (prefers-reduced-motion: reduce) {
        .menu {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .menu {
        transition-duration: 1ms;
    }

    @media (prefers-color-scheme: light) {
        .menu {
            box-shadow:
                inset 0 1px 0 white,
                inset 0 0 0 1px var(--glass-edge),
                0 18px 36px -14px rgb(0 0 0 / 0.22);
        }
    }

    .menu-header {
        padding: 2px 2px 3px;
    }

    .menu-rule {
        border: 0;
        height: 1px;
        margin: 2px 6px 4px;
        background: var(--glass-edge);
    }

    @media (prefers-reduced-transparency: reduce) {
        .menu {
            -webkit-backdrop-filter: none;
            backdrop-filter: none;
            background: var(--glass-fallback);
        }
    }

    .menu.start {
        left: 0;
    }

    .menu.center {
        left: 50%;
        translate: calc(-50% + var(--menu-shift, 0px)) 0;
    }

    .menu.end {
        right: 0;
    }

    .menu-item {
        width: 100%;
        padding: 8px 10px;
        gap: 10px;
        font-size: 14px;
        border-radius: 10px;
        color: var(--ink);
        text-align: left;
        cursor: pointer;
    }

    .menu-item:disabled {
        cursor: default;
    }

    .menu-item.on {
        background: var(--row-hover);
    }

    @media (hover: hover) {
        .menu-item:not(:disabled):hover {
            background: var(--row-hover);
        }
    }

    .detail {
        font-size: 11.5px;
        color: var(--ink-muted);
        margin-top: 2px;
    }

    .check {
        margin-left: auto;
        color: var(--accent);
    }

    .note {
        padding: 6px 10px 4px;
        font-size: 11.5px;
        color: var(--ink-muted);
    }
</style>

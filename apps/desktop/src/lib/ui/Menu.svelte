<script lang="ts">
    import type { Snippet } from "svelte";
    import Icon from "./Icon.svelte";
    import type { IconName } from "./icons.ts";

    export type MenuItem = { id: string; label: string; detail?: string; icon?: IconName };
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

<div class={["menu", align, below && "below"]} role="menu" {@attach dismiss}>
    {#if header}
        <div class="menu-header">
            {@render header()}
        </div>
        {#if items.length > 0 || note}
            <hr class="menu-rule" />
        {/if}
    {/if}
    {#each items as item (item.id)}
        {@const active = item.id === current}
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
    {#if note}
        <div class="note">{note}</div>
    {/if}
</div>

<style>
    .menu {
        position: absolute;
        bottom: calc(100% + 10px);
        z-index: var(--layer-menu);
        width: 236px;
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

    .menu.below {
        top: calc(100% + 8px);
        bottom: auto;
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
        translate: -50% 0;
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

    .menu-item.on,
    .menu-item:not(:disabled):hover {
        background: var(--row-hover);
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

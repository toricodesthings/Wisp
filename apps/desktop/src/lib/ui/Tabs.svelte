<script lang="ts" generics="T extends string">
    import Pressable from "./primitives/Pressable.svelte";
    import Icon from "./Icon.svelte";
    import type { IconName } from "./icons.ts";
    import { Glide } from "./primitives/glide.svelte.ts";
    import Mark from "./primitives/Mark.svelte";
    import Menu from "./Menu.svelte";
    import ProfilePicture from "./ProfilePicture.svelte";

    type Props = {
        items: { id: T; label: string; icon: IconName; picture?: string; dot?: boolean }[];
        more?: { id: T; label: string; icon: IconName; detail?: string }[];
        active?: T;
        size: "sm" | "md";
        onselect: (id: T) => void;
        onlook?: (x: number | null, y?: number) => void;
        onwarm?: (id: T) => void;
        /** Off where the expanding name would not fit; the name then stays for screen readers. */
        labels?: boolean;
    };
    let { items, more = [], active, size, onselect, onlook, onwarm, labels = true }: Props = $props();

    const OPEN_DELAY = 150;
    const CLOSE_DELAY = 200;

    let hovered = $state<T | "more" | null>(null);
    let drawer = $state(false);
    let moreEl = $state<HTMLButtonElement | null>(null);
    let timer = 0;
    const inMore = $derived(more.find((m) => m.id === active));
    const slotId = $derived(inMore ? "more" : active);
    const slot = $derived(inMore ?? { label: "More", icon: "more" as IconName });
    const shown = $derived(hovered ?? slotId);
    const glide = new Glide<T | "more">(
        () => "pages",
        () => slotId,
    );

    const later = (open: boolean, ms: number) => {
        clearTimeout(timer);
        timer = window.setTimeout(() => (drawer = open), ms);
    };

    const hold = () => () => clearTimeout(timer);

    function toggle(e: MouseEvent) {
        clearTimeout(timer);
        drawer = !drawer;
        // Enter and Space arrive as clicks with no pointer: move focus into the list.
        if (drawer && e.detail === 0) {
            requestAnimationFrame(() =>
                moreEl?.parentElement?.querySelector<HTMLButtonElement>('[role="menuitemradio"]')?.focus(),
            );
        }
    }

    function enter(id: T | "more", el: HTMLElement) {
        hovered = id;
        if (id !== "more") onwarm?.(id);
        const r = el.getBoundingClientRect();
        onlook?.(r.left + r.width / 2, r.top + r.height / 2);
    }

    function leave() {
        hovered = null;
        onlook?.(null);
    }
</script>

<div class={["tabs", size]} {@attach glide.attach}>
    <Mark {glide} />
    {#each items as item (item.id)}
        <Pressable
            class={["tab", active === item.id && "on"]}
            data-page-tab={item.id}
            aria-current={active === item.id ? "page" : undefined}
            aria-label={item.dot ? `${item.label}, new` : labels ? undefined : item.label}
            {@attach glide.track(item.id)}
            onclick={() => onselect(item.id)}
            onpointerenter={(e) => enter(item.id, e.currentTarget)}
            onpointerleave={leave}
            onfocus={(e) => enter(item.id, e.currentTarget)}
            onblur={leave}
        >
            {#if item.picture}
                <ProfilePicture src={item.picture} size={size === "sm" ? 20 : 22} iconSize={18} />
            {:else}
                <Icon name={item.icon} size={18} />
            {/if}
            {#if item.dot}
                <span class="dot"></span>
            {/if}
            {#if labels}
                <span class={["label", shown === item.id && "open"]}>
                    <span><span class="text">{item.label}</span></span>
                </span>
            {/if}
        </Pressable>
    {/each}
    {#if more.length}
        <span
            class="slot"
            role="presentation"
            onpointerenter={() => drawer && clearTimeout(timer)}
            onpointerleave={() => later(false, CLOSE_DELAY)}
            {@attach hold}
        >
            <Pressable
                class={["tab", slotId === "more" && "on"]}
                data-page-tab="more"
                aria-haspopup="menu"
                aria-expanded={drawer}
                aria-current={inMore ? "page" : undefined}
                bind:element={moreEl}
                {@attach glide.track("more")}
                onclick={toggle}
                onpointerenter={(e) => {
                    enter("more", e.currentTarget);
                    later(true, OPEN_DELAY);
                }}
                onpointerleave={leave}
                onfocus={(e) => enter("more", e.currentTarget)}
                onblur={leave}
            >
                <Icon name={slot.icon} size={18} />
                <span class={["label", shown === "more" && "open"]}>
                    <span><span class="text">{slot.label}</span></span>
                </span>
            </Pressable>
            {#if drawer}
                <Menu
                    below
                    align="end"
                    items={more}
                    current={inMore?.id ?? ""}
                    trigger={moreEl}
                    onpick={(id) => onselect(id as T)}
                    onclose={() => (drawer = false)}
                />
            {/if}
        </span>
    {/if}
</div>

<style>
    .tabs {
        position: relative;
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 4px;
        border-radius: 999px;
        background: var(--item);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 8%, transparent);
        --mark-inset: 4px;
    }

    .slot {
        position: relative;
        display: inline-flex;
    }

    :global(.pressable.tab) {
        position: relative;
        display: inline-flex;
        align-items: center;
        height: 28px;
        padding: 0 8px;
        border-radius: 999px;
        color: var(--ink-muted);
        font: 520 var(--t-sm)/1 var(--font-display);
        letter-spacing: 0.005em;
        cursor: pointer;
        transition:
            color 160ms var(--ease-fold),
            background-color 160ms var(--ease-fold),
            scale 160ms var(--ease-fold);
    }

    .dot {
        position: absolute;
        top: 6px;
        left: 20px;
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: var(--accent);
    }

    .md :global(.tab) {
        height: 32px;
        padding: 0 8px;
    }

    :global(.pressable.tab.on),
    :global(.pressable.tab:hover),
    :global(.pressable.tab:focus-visible) {
        color: var(--ink);
    }

    @media (hover: hover) {
        :global(.pressable.tab:not(.on):hover) {
            background: var(--row-hover);
        }
    }

    .label {
        display: grid;
        grid-template-columns: 0fr;
        overflow: hidden;
        opacity: 0;
        transition:
            grid-template-columns 380ms var(--ease-fold),
            opacity 180ms ease-out;
    }

    .label.open {
        grid-template-columns: 1fr;
        opacity: 1;
        transition:
            grid-template-columns 420ms var(--ease-unfold),
            opacity 260ms ease-out 80ms;
    }

    .label > span {
        min-width: 0;
    }

    .text {
        display: block;
        padding: 0 4px 0 6px;
        white-space: nowrap;
    }

    @media (prefers-reduced-motion: reduce) {
        .label,
        .label.open {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .label,
    :global(:root[data-calm="true"]) .label.open {
        transition: var(--still);
    }
</style>

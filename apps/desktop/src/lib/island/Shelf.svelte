<script lang="ts">
    import { getContext, type Snippet } from "svelte";
    import type { Layout } from "../settings.ts";
    import { weather } from "../modules/weather.svelte.ts";
    import { alignShelf } from "./align.ts";
    import { media } from "../modules/media.svelte.ts";
    import { settings } from "../settings.svelte.ts";
    import { MODULE_TABS } from "./modules.ts";
    import { NAV_SLOTS } from "./notch.ts";
    import { isSheet, shownModules, splitNav, type Page as StatePage, type Sheet } from "./state.ts";
    import { account } from "../modules/account.svelte.ts";
    import { warmKey, type Warm } from "./warm.ts";
    import { notices } from "../modules/notices.svelte.ts";
    import Tabs from "../ui/Tabs.svelte";
    import type { IconName } from "../ui/icons.ts";

    export type Page = StatePage;

    type Props = {
        layout: Layout;
        page: Page;
        onnavigate: (page: Page) => void;
        onlook?: (x: number | null, y?: number) => void;
        wide?: boolean;
        compactBottom?: boolean;
        stale?: boolean;
        backdrop?: Snippet;
        headerLeft?: Snippet;
        headerRight?: Snippet;
        left?: Snippet;
        right?: Snippet;
        anchor?: Snippet;
        under?: Snippet;
        body?: Snippet;
        bottom?: Snippet;
    };
    let {
        layout,
        page,
        onnavigate,
        onlook,
        wide,
        compactBottom,
        stale,
        backdrop,
        headerLeft,
        headerRight,
        left,
        right,
        anchor,
        under,
        body,
        bottom,
    }: Props = $props();

    const onwarm = getContext<Warm | undefined>(warmKey);

    const nav = $derived(
        splitNav(shownModules(settings.pageOrder, settings.pagesOff, weather.hasLocation, layout), NAV_SLOTS[layout]),
    );
    const PAGES = $derived(nav.bar.map((id) => MODULE_TABS[id]));
    const MORE = $derived(
        nav.more.map((id) => {
            const { label, icon } = MODULE_TABS[id];
            const detail =
                id === "weather" && weather.data && !weather.pending
                    ? `${weather.temp(weather.data.current.temperature_2m)}°`
                    : id === "music"
                      ? media.session?.title
                      : undefined;
            return { id, label, icon, detail };
        }),
    );
    const SHEETS = $derived<{ id: Sheet; label: string; icon: IconName; picture?: string; dot?: boolean }[]>([
        { id: "notifications", label: "Notifications", icon: "bell", dot: notices.fresh && page !== "notifications" },
        { id: "settings", label: "Settings", icon: "cog" },
        { id: "profile", label: "Profile", icon: "user", picture: account.picture },
    ]);
    const size = $derived(layout === "horizon" ? "md" : "sm");
</script>

<div
    class={[
        "shelf",
        layout,
        page === "notes" && "notes",
        isSheet(page) && "is-sheet",
        wide && "is-wide",
        stale && "stale",
    ]}
    data-layout={layout}
    {@attach alignShelf}
>
    {@render backdrop?.()}
    <div class="corner l">
        {#if headerLeft}
            {@render headerLeft()}
        {:else}
            <Tabs
                items={PAGES}
                more={MORE}
                active={isSheet(page) || page === "home" ? undefined : page}
                {size}
                onselect={onnavigate}
                {onlook}
                {onwarm}
            />
        {/if}
    </div>

    <div class="corner r">
        {#if headerRight}
            {@render headerRight()}
        {:else}
            <Tabs
                items={SHEETS}
                active={page === "notifications" ? page : undefined}
                {size}
                labels={layout === "horizon"}
                onselect={onnavigate}
                {onlook}
                {onwarm}
            />
        {/if}
    </div>

    {#snippet coreHead()}
        <div class="wisp-reserve" aria-hidden="true"></div>
        {@render anchor?.()}
        {#if under}
            <div class="under">{@render under()}</div>
        {/if}
    {/snippet}

    {#if layout === "horizon"}
        {@render left?.()}
        <div class="core">
            {@render coreHead()}
            {@render body?.()}
        </div>
        {@render right?.()}
    {:else}
        {@render coreHead()}
        {#if left || right}
            <div class="pair">
                {@render left?.()}
                {@render right?.()}
            </div>
        {/if}
        {@render body?.()}
    {/if}

    {#if bottom}
        <div class={["bottom-wrap", compactBottom && "compact"]}>
            {@render bottom()}
        </div>
    {/if}
</div>

<style>
    .shelf {
        --face: calc(4px + 64px * 0.543);
        --shelf-gap: 16px;
        position: relative;
        width: 100%;
        padding: 4px 16px 16px;
        color: var(--ink);
    }

    .shelf.horizon {
        --anchor-size: var(--t-hero);
        --sub-size: 18px;
    }

    .shelf.vertical {
        --anchor-size: 64px;
        --sub-size: 19px;
        display: flex;
        flex-direction: column;
        align-items: center;
    }

    .wisp-reserve {
        height: 64px;
        width: 124px;
        margin-bottom: var(--shelf-gap);
        flex: none;
    }

    .corner {
        position: absolute;
        top: var(--face);
        translate: 0 -50%;
        display: flex;
        align-items: center;
        gap: 4px;
        z-index: 2;
    }

    .shelf.horizon .corner.l {
        left: 16px;
    }

    .corner.l > :global(:not(.tabs)) {
        text-box-trim: trim-both;
        text-box-edge: cap alphabetic;
    }

    .shelf.horizon .corner.r {
        right: 16px;
    }

    .shelf.vertical .corner.l {
        left: 16px;
    }

    .shelf.vertical .corner.r {
        right: 16px;
    }

    .core {
        width: 260px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
    }

    .is-sheet .core,
    .is-wide .core {
        width: 100%;
    }

    .shelf:not(.notes) :is(.core, .pair, .bottom-wrap) {
        animation: page-in 160ms ease-out backwards;
    }

    @keyframes page-in {
        from {
            opacity: 0;
            translate: 0 6px;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .shelf:not(.notes) :is(.core, .pair, .bottom-wrap) {
            animation: fade-in 160ms ease-out;
        }
    }

    :global(:root[data-calm="true"]) .shelf:not(.notes) :is(.core, .pair, .bottom-wrap) {
        animation: fade-in 160ms ease-out;
    }

    .stale :global(.wing),
    .stale :global([data-anchor]) {
        opacity: 0.55;
    }

    .under {
        margin-top: 8px;
        min-height: 13px;
        display: grid;
        place-items: center;
        gap: 8px;
    }

    .pair {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        margin-top: 24px;
        padding: 0 8px;
    }

    .bottom-wrap {
        width: 100%;
        margin-top: 20px;
    }

    .bottom-wrap.compact {
        margin-top: 20px;
    }
</style>

<script lang="ts">
    import type { Snippet } from "svelte";
    import type { Layout } from "../settings.ts";
    import { alignShelf } from "./align.ts";
    import Tabs from "../ui/Tabs.svelte";
    import type { IconName } from "../ui/icons.ts";

    export type Page = "home" | "clock" | "settings";

    type Props = {
        layout: Layout;
        page: Page;
        onnavigate: (page: Page) => void;
        onlook?: (x: number | null, y?: number) => void;
        headerLeft?: Snippet;
        headerRight?: Snippet;
        left?: Snippet;
        right?: Snippet;
        anchor?: Snippet;
        under?: Snippet;
        body?: Snippet;
        bottom?: Snippet;
    };
    let { layout, page, onnavigate, onlook, headerLeft, headerRight, left, right, anchor, under, body, bottom }: Props =
        $props();

    const PAGES: { id: "home" | "clock"; label: string; icon: IconName }[] = [
        { id: "home", label: "Home", icon: "home" },
        { id: "clock", label: "Clock", icon: "clock" },
    ];
    const SETTINGS: { id: "settings"; label: string; icon: IconName }[] = [
        { id: "settings", label: "Settings", icon: "cog" },
    ];
    const size = $derived(layout === "horizon" ? "md" : "sm");
</script>

<div class={["shelf", layout, page === "settings" && "is-settings"]} data-layout={layout} {@attach alignShelf}>
    <div class="corner l">
        {#if headerLeft}
            {@render headerLeft()}
        {:else}
            <Tabs items={PAGES} active={page === "settings" ? undefined : page} {size} onselect={onnavigate} {onlook} />
        {/if}
    </div>

    <div class="corner r">
        {#if headerRight}
            {@render headerRight()}
        {:else}
            <Tabs items={SETTINGS} {size} onselect={onnavigate} {onlook} />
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
        <div class="bottom-wrap">
            {@render bottom()}
        </div>
    {/if}
</div>

<style>
    .shelf {
        --face: calc(4px + 64px * 0.543);
        position: relative;
        width: 100%;
        padding: 4px 16px 16px;
        color: var(--ink);
    }

    .shelf.horizon {
        --anchor-size: 56px;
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
        left: 22px;
    }

    .shelf.horizon .corner.r {
        right: 22px;
    }

    .shelf.horizon.is-settings .corner.l {
        left: 28px;
    }

    .shelf.vertical .corner.l {
        left: 18px;
    }

    .shelf.vertical .corner.r {
        right: 18px;
    }

    .shelf.vertical.is-settings .corner.l {
        left: 20px;
    }

    .core {
        width: 260px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
    }

    .is-settings .core {
        width: 100%;
    }

    .under {
        margin-top: 10px;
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
        margin-top: 22px;
    }
</style>

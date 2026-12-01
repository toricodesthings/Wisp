<script lang="ts">
    import type { Snippet } from "svelte";
    import Skeleton from "./primitives/Skeleton.svelte";

    type Props = {
        side: "l" | "r";
        layout: "horizon" | "vertical";
        lead?: Snippet;
        top?: Snippet;
        figure?: string;
        unit?: string;
        figureTone?: "ink" | "accent" | "soft";
        figureSize?: string;
        line?: Snippet;
        pending?: boolean;
    };
    let {
        side,
        layout,
        lead,
        top,
        figure,
        unit = "",
        figureTone = "ink",
        figureSize = "",
        line,
        pending = false,
    }: Props = $props();
</script>

<div class={[layout === "horizon" ? "wing" : "w", side]}>
    <div class="w-top">
        {#if pending}
            <Skeleton w={layout === "horizon" ? 40 : 38} h={layout === "horizon" ? 40 : 38} r={999} />
            <div class="display fig"><Skeleton w="2.2ch" h="0.7em" /><span class="base"></span></div>
        {:else if top}
            {@render top()}
        {:else}
            {@render lead?.()}
            {#if figure !== undefined}
                <div
                    class={["display fig", figureTone === "accent" && "accent", figureTone === "soft" && "soft"]}
                    style:font-size={figureSize || undefined}
                >
                    {figure}<span class="base"></span>{#if unit}<span class="sub">{unit}</span>{/if}
                </div>
            {/if}
        {/if}
    </div>
    {#if pending}
        <div class="w-line"><Skeleton w="9em" /></div>
    {:else if line}
        <div class="w-line">
            {@render line()}
        </div>
    {/if}
</div>

<style>
    .wing {
        position: absolute;
        top: 0;
        width: 210px;
        display: flex;
        flex-direction: column;
    }

    .wing.l {
        left: 28px;
    }

    .wing.r {
        right: 28px;
        align-items: flex-end;
        text-align: right;
    }

    .w {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
    }

    .w.r {
        align-items: flex-end;
        text-align: right;
    }

    .w-top {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .w .w-top {
        gap: 10px;
    }

    .wing.r .w-top,
    .w.r .w-top {
        flex-direction: row-reverse;
    }

    .fig {
        font-size: 36px;
        font-weight: 450;
        white-space: nowrap;
        color: var(--ink);
    }

    .w .fig {
        font-size: 32px;
    }

    .fig.accent {
        color: var(--accent);
    }

    .fig.soft {
        color: var(--ink-soft);
    }

    .fig .sub {
        font-size: 15px;
        font-weight: 400;
        color: var(--ink-muted);
        letter-spacing: 0;
        margin-left: 4px;
    }

    .w .fig .sub {
        font-size: 14px;
        margin-left: 3px;
    }

    .base {
        display: inline-block;
        width: 0;
        height: 0;
    }

    .w-line {
        font-size: 13px;
        color: var(--ink-soft);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
    }

    .w .w-line {
        font-size: 12.5px;
    }
</style>

<script lang="ts">
    import Skeleton from "./primitives/Skeleton.svelte";
    type Props = {
        main: string;
        seconds?: string;
        suffix?: string;
        suffixSize?: string;
        tone?: "ink" | "accent" | "lunar";
        pending?: boolean;
    };
    let { main, seconds = "", suffix = "", suffixSize = "", tone = "ink", pending = false }: Props = $props();
</script>

<div class={["display anchor", tone === "accent" && "accent", tone === "lunar" && "lunar"]} data-anchor>
    {#if suffix}
        <span class="sub ghost" style:font-size={suffixSize || undefined} aria-hidden="true">{suffix}</span>
    {/if}
    <span class={[!pending && "fade-in"]}>
        {#if pending}<Skeleton w="1.6ch" h="0.7em" />{:else}{main}{/if}
    </span>{#if seconds}<span class="seconds">{seconds}</span>{/if}<span class="base"></span>
    {#if suffix}
        <span class="sub" style:font-size={suffixSize || undefined}>{suffix}</span>
    {/if}
</div>

<style>
    .anchor {
        font-size: var(--anchor-size, var(--t-hero));
        word-spacing: -0.2em;
        font-weight: 450;
        text-box-trim: trim-start;
        text-box-edge: cap alphabetic;
        white-space: nowrap;
        color: var(--ink);
    }

    .anchor :global(.skeleton) {
        vertical-align: baseline;
    }

    .anchor.accent {
        color: var(--accent);
    }

    .anchor.lunar {
        color: var(--lunar);
    }

    .seconds {
        color: var(--ink-muted);
    }

    .sub {
        font-size: var(--sub-size, var(--t-md));
        font-weight: 400;
        color: var(--ink-muted);
        letter-spacing: 0;
        margin-left: 4px;
    }

    .sub.ghost {
        visibility: hidden;
        margin: 0 4px 0 0;
    }

    .base {
        display: inline-block;
        width: 0;
        height: 0;
    }
</style>

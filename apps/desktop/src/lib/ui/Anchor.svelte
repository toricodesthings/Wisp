<script lang="ts">
    type Props = {
        main: string;
        seconds?: string;
        suffix?: string;
        suffixSize?: string;
        tone?: "ink" | "accent" | "lunar";
    };
    let { main, seconds = "", suffix = "", suffixSize = "", tone = "ink" }: Props = $props();
</script>

<div class={["display anchor", tone === "accent" && "accent", tone === "lunar" && "lunar"]} data-anchor>
    {#if suffix}
        <span class="sub ghost" style:font-size={suffixSize || undefined} aria-hidden="true">{suffix}</span>
    {/if}
    <span>{main}</span>{#if seconds}<span class="seconds">{seconds}</span>{/if}<span class="base"></span>
    {#if suffix}
        <span class="sub" style:font-size={suffixSize || undefined}>{suffix}</span>
    {/if}
</div>

<style>
    .anchor {
        font-size: var(--anchor-size, 56px);
        font-weight: 450;
        margin-top: 10px;
        white-space: nowrap;
        color: var(--ink);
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
        font-size: var(--sub-size, 18px);
        font-weight: 400;
        color: var(--ink-muted);
        letter-spacing: 0;
        margin-left: 5px;
    }

    .sub.ghost {
        visibility: hidden;
        margin: 0 5px 0 0;
    }

    .base {
        display: inline-block;
        width: 0;
        height: 0;
    }
</style>

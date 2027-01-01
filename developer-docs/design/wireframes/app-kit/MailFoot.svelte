<script lang="ts">
    // One quiet line: what just happened and its way back, else the source's state when it isn't live.
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import type { MailDesk } from "./mail.svelte.ts";

    type Props = {
        desk: MailDesk;
        /** Left-aligned on a line of its own. Without it, what just happened floats over the page and takes no room. */
        line?: boolean;
    };
    let { desk, line = false }: Props = $props();
</script>

<div class={["mail-foot", line && "line"]} role="status">
    {#if desk.done}
        <div class={["what", !line && "float over fade-in"]}>
            <span>{desk.done.text}</span>
            {#if desk.done.undo}<Button size="chip" aria-keyshortcuts="Control+Z" onclick={desk.undo}>Undo</Button>{/if}
        </div>
    {/if}
    {#if line && desk.done}
        <!-- One line holds one thing: what just happened comes first. -->
    {:else if desk.checking}
        <span>Checking for mail</span>
    {:else if desk.offline}
        <span>Offline for 10 min</span>
        <Button size="chip" onclick={desk.check}>Try again</Button>
    {:else if desk.source === "stale"}
        <span>Last checked 42 min ago</span>
        <Button size="chip" onclick={desk.check}>Check now</Button>
    {/if}
</div>

<style>
    .mail-foot {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: center;
        gap: 12px;
        position: relative;
        min-width: 0;
        font-size: var(--t-xs);
        line-height: 1.4;
        color: var(--ink-muted);
    }

    .line {
        flex: 1;
        justify-content: start;
    }

    .what {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 28px;
    }

    .over {
        position: absolute;
        bottom: calc(100% + 12px);
        z-index: var(--layer-menu);
        max-width: 100%;
        padding: 6px 6px 6px 16px;
        border-radius: 999px;
        color: var(--ink-soft);
    }

    .over :global(.btn) {
        margin-left: 4px;
    }
</style>

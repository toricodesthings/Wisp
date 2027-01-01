<script lang="ts">
    // Nothing to show, said once.
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import { TABS } from "./mail.ts";
    import type { MailDesk } from "./mail.svelte.ts";

    let { desk }: { desk: MailDesk } = $props();
    const query = $derived(desk.find.trim());
    const tab = $derived(TABS.find((t) => t.id === desk.tab)?.label);
</script>

<div class="mail-quiet fade-in">
    {#if query}
        <b>No mail matches “{query}”</b>
        <Button size="chip" onclick={() => desk.search("")}>Clear search</Button>
    {:else}
        <b>Nothing in {tab}</b>
        <p>New mail appears here by itself</p>
    {/if}
</div>

<style>
    .mail-quiet {
        display: grid;
        align-content: center;
        justify-items: center;
        gap: 8px;
        height: 100%;
        padding: 24px;
        text-align: center;
        font-size: var(--t-sm);
        line-height: 1.43;
        color: var(--ink-muted);
        overflow-wrap: anywhere;
    }

    b {
        font: 550 var(--t-md)/1.2 var(--font-display);
        color: var(--ink);
    }

    p {
        margin: 0;
    }
</style>

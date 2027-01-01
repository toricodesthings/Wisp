<script lang="ts">
    // The words of one mail, newest message first to hand; earlier ones wait behind one button.
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import { GLYPH, time, type Mail } from "./mail.ts";

    let { mail }: { mail: Mail } = $props();
    let all = $state(false);
    const shown = $derived(all ? mail.messages : mail.messages.slice(-1));
</script>

<div class="mail-body">
{#if mail.messages.length > 1}
    <Button size="chip" class="earlier" aria-expanded={all} onclick={() => (all = !all)}>{all ? "Hide earlier messages" : "Show earlier messages"}</Button>
{/if}
{#each shown as m (m.atMs)}
    <article dir="auto">
        <header>
            <b>{m.from.name}</b>
            <time>{time(m.atMs)}</time>
        </header>
        {#each m.text as line, i (i)}<p dir="auto">{line}</p>{/each}
        {#each m.files ?? [] as file (file)}
            <span class="file"><Icon name={GLYPH.file} size={16} />{file}</span>
        {/each}
    </article>
{/each}
</div>

<style>
    .mail-body {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        width: 100%;
    }

    article {
        display: grid;
        gap: 12px;
        overflow-wrap: anywhere;
    }

    article + article {
        margin-top: 8px;
    }

    :global(.btn.earlier) {
        justify-self: start;
    }

    header {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 16px;
        font-size: var(--t-xs);
        line-height: 1.5;
        color: var(--ink-muted);
    }

    b {
        font-weight: 500;
        color: var(--ink-soft);
    }

    time {
        flex: none;
    }

    p {
        margin: 0;
        font-size: var(--t-sm);
        line-height: 1.6;
        color: var(--ink);
        user-select: text;
    }

    .file {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: var(--t-xs);
        line-height: 1.5;
        color: var(--ink-soft);
    }
</style>

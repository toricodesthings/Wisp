<script lang="ts">
    import "./icons.ts";
    import NoticeStage from "../../../app-kit/NoticeStage.svelte";
    import Group from "../../../../../../apps/desktop/src/lib/ui/Group.svelte";
    import Button from "../../../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import Letter from "./Letter.svelte";
    import NoticeRow from "./NoticeRow.svelte";
</script>

<NoticeStage width={() => 380} ownUndo>
    {#snippet glance({ notice, more, open, act })}
        <Letter {notice} {more} onopen={open} onact={act} />
    {/snippet}
    {#snippet centre(c)}
        <div class="apps">
            {#each Object.entries(Object.groupBy(c.list, (n) => n.app)) as [app, items = []] (app)}
                <section>
                    <header>
                        <h3>{app}</h3>
                        {#if items.length > 1}<Button size="chip" variant="ghost" aria-label="Clear {app}" onclick={() => c.clear(app)}>Clear</Button>{/if}
                    </header>
                    <Group>
                        {#each items as n (n.id)}<NoticeRow notice={n} onopen={() => c.open(n)} ondismiss={() => c.dismiss(n)} />{/each}
                    </Group>
                </section>
            {/each}
        </div>
        <div class="foot" role="status">
            {#if c.cleared}
                <span>{c.cleared === 1 ? "Notification cleared" : `${c.cleared} notifications cleared`}</span>
                <Button size="chip" onclick={c.undo}>Undo</Button>
            {:else if c.list.length > 1}
                <Button size="chip" onclick={() => c.clear()}>Clear all</Button>
            {/if}
        </div>
    {/snippet}
</NoticeStage>

<style>
    .apps {
        display: grid;
        gap: 12px;
        width: min(560px, 100%);
        max-height: 336px;
        padding-bottom: 24px;
        overflow-y: auto;
        mask-image: linear-gradient(to top, transparent, black 24px);
        scrollbar-width: thin;
        scrollbar-color: var(--glass-edge) transparent;
        scrollbar-gutter: stable both-edges;
    }
    header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 28px;
        padding: 0 12px;
    }
    h3 {
        margin: 0;
        font: 500 var(--t-xs)/16px var(--font-sans);
        color: var(--ink-muted);
    }
    .foot {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        height: 28px;
        margin-top: 12px;
        font-size: var(--t-xs);
        color: var(--ink-muted);
    }
</style>

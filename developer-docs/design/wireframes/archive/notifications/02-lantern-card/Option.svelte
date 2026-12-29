<script lang="ts">
    import "../icons.ts";
    import AppMark from "../../../app-kit/AppMark.svelte";
    import Letter from "../../../app-kit/Letter.svelte";
    import NoticeRow from "../../../app-kit/NoticeRow.svelte";
    import NoticeStage from "../../../app-kit/NoticeStage.svelte";
    import Group from "../../../../../../apps/desktop/src/lib/ui/Group.svelte";
    import Button from "../../../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
</script>

<NoticeStage width={() => 380}>
    {#snippet glance({ notice, more, open, act })}
        <div class="card"><Letter {notice} {more} onopen={open} onact={act} /></div>
    {/snippet}
    {#snippet centre(c)}
        <div class="apps">
            {#each Object.entries(Object.groupBy(c.list, (n) => n.app)) as [app, items = []] (app)}
                <section>
                    <header>
                        <AppMark notice={items[0]} size={20} /><h3>{app}</h3>
                        <Button size="chip" variant="ghost" aria-label="Clear {app}" onclick={() => c.clear(app)}>Clear</Button>
                    </header>
                    <Group>
                        {#each items as n (n.id)}<NoticeRow notice={n} mark={false} onopen={() => c.open(n)} ondismiss={() => c.dismiss(n)} />{/each}
                    </Group>
                </section>
            {/each}
        </div>
        {#if c.list.length > 1}<div class="foot"><Button size="chip" onclick={() => c.clear()}>Clear all</Button></div>{/if}
    {/snippet}
</NoticeStage>

<style>
    .card {
        padding-top: 56px;
    }
    .apps {
        display: grid;
        gap: 16px;
        width: min(560px, 100%);
        max-height: 340px;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: var(--glass-edge) transparent;
        scrollbar-gutter: stable both-edges;
    }
    header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 4px 4px 12px;
    }
    h3 {
        flex: 1;
        margin: 0;
        font: 550 var(--t-sm)/1 var(--font-display);
    }
    .foot {
        padding-top: 16px;
    }
</style>

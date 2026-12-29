<script lang="ts">
    import "../icons.ts";
    import AppMark from "../../../app-kit/AppMark.svelte";
    import NoticeRow from "../../../app-kit/NoticeRow.svelte";
    import NoticeStage from "../../../app-kit/NoticeStage.svelte";
    import Button from "../../../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
</script>

<NoticeStage inline popover width={() => 560}>
    {#snippet glance({ notice, more, near, open, act })}
        <button type="button" class="line" onclick={open} aria-label="Open {notice.app}: {notice.title}, {notice.body}">
            <span class="who settle"><AppMark {notice} /><span class="name">{notice.title}</span>{#if more}<span class="more">· {more} more</span>{/if}</span>
            <span class="gap"></span>
            <span class="words settle" style:--i="1">{near && !notice.hold ? notice.app : notice.body}{#if more} · {more} more{/if}</span>
        </button>
        {#if near && (!notice.hold || notice.actions.length)}
            <div class="rest">
                {#if !notice.hold}<p class="settle">{notice.body}</p>{/if}
                {#if notice.actions.length}
                    <div class="acts settle" style:--i="1">
                        {#each notice.actions as label, i (label)}
                            <Button size="chip" variant={notice.hold && i === 0 ? "lit" : "control"} onclick={act}>{label}</Button>
                        {/each}
                    </div>
                {/if}
            </div>
        {/if}
    {/snippet}
    {#snippet centre(c)}
        <div class="list">
            {#each c.list as n (n.id)}<NoticeRow notice={n} onopen={() => c.open(n)} ondismiss={() => c.dismiss(n)} />{/each}
        </div>
        {#if c.list.length > 1}<div class="foot"><Button size="chip" onclick={() => c.clear()}>Clear all</Button></div>{/if}
    {/snippet}
</NoticeStage>

<style>
    .line {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 96px minmax(0, 1fr);
        align-items: center;
        width: 100%;
        height: 44px;
        padding: 0 16px 0 8px;
        cursor: pointer;
    }
    .who {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
    }
    .name,
    .words {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: var(--t-sm);
        text-align: left;
    }
    .name {
        font-family: var(--font-display);
        font-weight: 550;
    }
    .words {
        color: var(--ink-soft);
        text-align: right;
    }
    .more {
        margin-left: -4px;
        font-size: var(--t-xs);
        color: var(--ink-muted);
        white-space: nowrap;
    }
    .rest {
        display: grid;
        justify-items: center;
        gap: 12px;
        padding: 8px 48px 20px;
        text-align: center;
    }
    p {
        margin: 0;
        font-size: var(--t-sm);
        line-height: 1.45;
        color: var(--ink-soft);
        text-wrap: balance;
    }
    .acts {
        display: flex;
        gap: 8px;
    }
    .list {
        max-height: 168px;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: var(--glass-edge) transparent;
    }
    .foot {
        display: grid;
        justify-items: center;
        padding: 8px;
    }
</style>

<script lang="ts">
    import "../icons.ts";
    import AppMark from "../../../app-kit/AppMark.svelte";
    import Letter from "../../../app-kit/Letter.svelte";
    import NoticeStage from "../../../app-kit/NoticeStage.svelte";
    import { when } from "../../../app-kit/notices.ts";
    import Button from "../../../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    let picked = $state<number | null>(null);
</script>

<NoticeStage width={(near) => (near ? 380 : 240)}>
    {#snippet glance({ notice, more, near, open, act })}
        <div class={["drop", near && "near"]}>
            {#if near}
                <Letter {notice} {more} onopen={open} onact={act} />
            {:else}
                <div class="who settle"><AppMark {notice} size={20} /><b>{notice.title}</b>{#if more}<span>· {more} more</span>{/if}</div>
            {/if}
        </div>
    {/snippet}
    {#snippet centre(c)}
        {const open = c.list.find((n) => n.id === picked) ?? c.list[0]}
        {#if open}
            <div class="split">
                <div class="times">
                    {#each c.list as n (n.id)}
                        <button type="button" class={["row item", n === open && "on"]} aria-current={n === open} onclick={() => (picked = n.id)}>
                            <AppMark notice={n} size={28} /><span class="name">{n.title}</span><span class="time">{when(n.ago)}</span>
                        </button>
                    {/each}
                </div>
                <article class="carved">
                    <span class="from"><AppMark notice={open} size={20} />{open.app} · {when(open.ago)}</span>
                    <h3>{open.title}</h3>
                    <p>{open.body}</p>
                    <div class="acts">
                        <Button size="chip" onclick={() => c.dismiss(open)}>Clear</Button>
                        <Button size="chip" variant="lit" onclick={() => c.open(open)}>Open {open.app}</Button>
                    </div>
                </article>
            </div>
            {#if c.list.length > 1}<div class="foot"><Button size="chip" onclick={() => c.clear()}>Clear all</Button></div>{/if}
        {/if}
    {/snippet}
</NoticeStage>

<style>
    .drop {
        padding-top: 56px;
    }
    .drop.near {
        padding-top: 56px;
    }
    .who,
    .from {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
    }
    .who {
        padding: 0 16px 12px;
        font-size: var(--t-sm);
        color: var(--ink-muted);
    }
    .who b {
        font: 550 var(--t-sm)/1 var(--font-display);
        color: var(--ink);
    }
    .split {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        width: 100%;
    }
    :global([data-layout="vertical"]) .split {
        grid-template-columns: 1fr;
    }
    .times {
        max-height: 300px;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: var(--glass-edge) transparent;
    }
    .item {
        width: 100%;
        padding: 8px 12px;
        font-size: var(--t-sm);
        text-align: left;
        cursor: pointer;
    }
    .item:hover,
    .item.on {
        background: var(--row-hover);
    }
    .name {
        flex: 1;
    }
    .time,
    .from {
        font-size: var(--t-xs);
        color: var(--ink-muted);
    }
    article {
        display: grid;
        align-content: center;
        justify-items: center;
        gap: 8px;
        padding: 24px;
        text-align: center;
    }
    h3 {
        margin: 0;
        font: 550 var(--t-md)/1.2 var(--font-display);
    }
    p {
        margin: 0 0 8px;
        font-size: var(--t-sm);
        line-height: 1.45;
        color: var(--ink-soft);
        text-wrap: balance;
    }
    .acts {
        display: flex;
        gap: 8px;
    }
    .foot {
        padding-top: 16px;
    }
</style>

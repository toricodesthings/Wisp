<script lang="ts">
    import { tick } from "svelte";
    import { flip } from "svelte/animate";
    import "./icons.ts";
    import Icon from "../../../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import Pressable from "../../../../../../apps/desktop/src/lib/ui/primitives/Pressable.svelte";
    import Search from "../../../../../../apps/desktop/src/lib/ui/primitives/Search.svelte";
    import Segmented from "../../../../../../apps/desktop/src/lib/ui/primitives/Segmented.svelte";
    import Skeleton from "../../../../../../apps/desktop/src/lib/ui/primitives/Skeleton.svelte";
    import { still } from "../../../../../../apps/desktop/src/lib/ui/motion.ts";
    import MailActions from "../../../app-kit/MailActions.svelte";
    import MailBody from "../../../app-kit/MailBody.svelte";
    import MailCode from "../../../app-kit/MailCode.svelte";
    import MailFoot from "../../../app-kit/MailFoot.svelte";
    import MailQuiet from "../../../app-kit/MailQuiet.svelte";
    import MailReply from "../../../app-kit/MailReply.svelte";
    import MailStage from "../../../app-kit/MailStage.svelte";
    import MailWriter from "../../../app-kit/MailWriter.svelte";
    import { GLYPH, TABS, last, names, snippet, time, title, type Mail } from "../../../app-kit/mail.ts";
    import type { MailDesk } from "../../../app-kit/mail.svelte.ts";

    /** The row the keyboard is on. It outlives the row, so clearing one lands on the next. */
    let here = $state(0);
    let box = $state<HTMLElement>();
    let now = $state.raw<Mail | null>(null);

    const rows = () => [...(box?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];

    async function land(at: number) {
        await tick();
        const all = rows();
        here = Math.max(0, Math.min(at, all.length - 1));
        all[here]?.focus();
    }

    function keys(e: KeyboardEvent, desk: MailDesk) {
        if (e.defaultPrevented || desk.writing || (e.target as HTMLElement).matches("input, textarea")) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const by = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 }[e.key];
        now = desk.open ?? desk.list[here] ?? null;
        if (by) {
            e.preventDefault();
            const on = rows().includes(document.activeElement as HTMLElement) || desk.openId !== null;
            desk.show(null);
            void land(on ? here + by : here);
        } else if (["e", "#", "Delete"].includes(e.key)) void land(here);
    }

    const toggle = (desk: MailDesk, m: Mail, i: number) => {
        here = i;
        desk.show(desk.openId === m.id ? null : m.id);
    };

    /** An opened mail takes the whole list height, so it reads from its first line. */
    const top = (node: HTMLElement) => {
        const list = node.closest<HTMLElement>(".list");
        list?.scrollTo({ top: node.offsetTop });
    };
</script>

<MailStage focused={() => now} onkeys={keys}>
    {#snippet page(desk)}
        <div class="inbox">
            <div class="top">
                <Search value={desk.find} oninput={(e) => desk.search(e.currentTarget.value)}
                    onkeydown={(e) => {
                        if (e.key !== "ArrowDown" && e.key !== "Enter") return;
                        e.preventDefault();
                        void land(0);
                    }}
                    label="Search mail" placeholder="Search">
                    {#snippet trailing()}{#if !desk.find}<kbd>/</kbd>{/if}{/snippet}
                </Search>
                {#if desk.find.trim()}
                    <span class="caption">Results from every tab</span>
                {:else}
                    <Segmented items={TABS} value={desk.tab} label="Mail tabs" onchange={desk.pick} />
                {/if}
                <Button size="sm" class="write" selected={desk.writing} aria-keyshortcuts="C" onclick={desk.write}>
                    <Icon name={GLYPH.write} size={16} />{desk.hasDraft ? "Draft" : "Write"}
                </Button>
            </div>

            {#if desk.writing}
                <div class="sheet settle"><MailWriter {desk} /></div>
            {:else}
                {#if desk.offer && desk.openId === null}<MailCode {desk} mail={desk.offer} />{/if}
                <div class="list scroll-thin" bind:this={box}>
                    {#if desk.source === "loading"}
                        {#each [52, 64, 40, 58, 48, 60, 44] as w (w)}<div class="ghost"><Skeleton w={120} h={12} /><Skeleton w="{w}%" h={12} /></div>{/each}
                    {:else}
                        {#each desk.list as m, i (m.id)}
                            {const open = $derived(m.id === desk.openId)}
                            <article class={["mail", open && "open", m.unread && "unread"]} animate:flip={{ duration: still() ? 0 : 200 }} {@attach open ? top : null}>
                                <header>
                                    <Pressable class="line" data-row aria-expanded={open} tabindex={i === here ? 0 : -1} onfocus={() => (here = i)} onclick={() => toggle(desk, m, i)}>
                                        <span class="dot" role={m.unread ? "img" : undefined} aria-label={m.unread ? "Unread" : undefined}></span>
                                        {#if open}
                                            <span class={["head", !m.subject && "none"]} dir="auto">{title(m)}</span>
                                        {:else}
                                            <span class="who"><bdi>{names(m)}</bdi></span>
                                            <span class="what"><bdi class={["subject", !m.subject && "none"]}>{title(m)}</bdi><bdi class="bit">{snippet(m)}</bdi></span>
                                            <span class="when">{#if m.star}<Icon name={GLYPH.starred} size={14} />{/if}{time(last(m).atMs)}</span>
                                        {/if}
                                    </Pressable>
                                    <div class="acts">
                                        <MailActions {desk} mail={m} size={32} tabbable={open} oncleared={() => land(i)} />
                                        {#if open}<Button size={32} variant="ghost" aria-label="Open in Gmail" onclick={desk.browser}><Icon name="external" size={18} /></Button>{/if}
                                    </div>
                                </header>
                                {#if open}
                                    <div class="body fade-in">
                                        <div class="read scroll-thin">
                                            <MailCode {desk} mail={m} />
                                            <MailBody mail={m} />
                                        </div>
                                        <MailReply {desk} mail={m} />
                                    </div>
                                {/if}
                            </article>
                        {:else}
                            <MailQuiet {desk} />
                        {/each}
                    {/if}
                </div>
            {/if}
            <MailFoot {desk} />
        </div>
    {/snippet}
</MailStage>

<style>
    /* Corners: option.css may not hold them. */
    .inbox :global(.mail) {
        border-radius: var(--r-row);
    }

    .inbox :global(.line) {
        border-radius: var(--r-row);
    }

    .inbox :global(.dot) {
        border-radius: 999px;
    }

    .inbox :global(.sheet) {
        border-radius: var(--r-group);
    }
</style>

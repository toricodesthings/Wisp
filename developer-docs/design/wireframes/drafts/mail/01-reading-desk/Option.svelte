<script lang="ts">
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
    import { GLYPH, TABS, last, names, snippet, time, title } from "../../../app-kit/mail.ts";
    import type { MailDesk } from "../../../app-kit/mail.svelte.ts";

    const reveal = (on: boolean) => (node: HTMLElement) => {
        if (on) node.scrollIntoView({ block: "nearest" });
    };

    function arrows(e: KeyboardEvent, desk: MailDesk) {
        const by = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 }[e.key] as 1 | -1 | undefined;
        if (!by || e.defaultPrevented || desk.writing || (e.target as HTMLElement).matches("input, textarea")) return;
        e.preventDefault();
        desk.step(by);
    }
</script>

<MailStage wide reads onkeys={arrows}>
    {#snippet page(desk)}
        <div class="desk">
            <div class="col">
                <Search value={desk.find} oninput={(e) => desk.search(e.currentTarget.value)} onkeydown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "Enter") e.currentTarget.blur();
                }} label="Search mail" placeholder="Search all mail">
                    {#snippet trailing()}{#if !desk.find}<kbd>/</kbd>{/if}{/snippet}
                </Search>
                <div class="tabs">
                    {#if desk.find.trim()}
                        <span class="caption">Results from every tab</span>
                    {:else}
                        <Segmented items={TABS} value={desk.tab} label="Mail tabs" compact onchange={desk.pick} />
                    {/if}
                </div>
                <div class="list scroll-thin">
                    {#if desk.source === "loading"}
                        {#each [64, 48, 72, 56, 60] as w (w)}<div class="ghost"><Skeleton w="{w}%" h={12} /><Skeleton w="88%" h={12} /></div>{/each}
                    {:else}
                        {#each desk.list as m (m.id)}
                            <div animate:flip={{ duration: still() ? 0 : 200 }}>
                            <Pressable
                                class={["desk-row", m.id === desk.openId && "on", m.unread && "unread"]}
                                aria-current={m.id === desk.openId}
                                onclick={() => desk.show(m.id)}
                                {@attach reveal(m.id === desk.openId)}
                            >
                                <span class="dot" role={m.unread ? "img" : undefined} aria-label={m.unread ? "Unread" : undefined}></span>
                                <span class="who"><bdi>{names(m)}</bdi></span>
                                <span class="when">{#if m.star}<Icon name={GLYPH.starred} size={14} />{/if}{time(last(m).atMs)}</span>
                                <span class={["what", !m.subject && "none"]}><bdi>{title(m)}</bdi>{#if !m.subject}<bdi class="bit">{snippet(m)}</bdi>{/if}</span>
                            </Pressable>
                            </div>
                        {/each}
                    {/if}
                </div>
                <div class="base">
                    <MailFoot {desk} line />
                    <Button size={40} variant={desk.writing ? "control" : "lit"} aria-label={desk.hasDraft ? "Open your draft" : "Write a mail"} aria-keyshortcuts="C" onclick={desk.write}>
                        <Icon name={GLYPH.write} size={18} />
                    </Button>
                </div>
            </div>
            <section class="reader" aria-label="Open mail">
                {#if desk.offer}<div class="offer"><MailCode {desk} mail={desk.offer} /></div>{/if}
                {#if desk.writing}
                    <MailWriter {desk} />
                {:else if desk.source === "loading"}
                    <div class="ghost lines"><Skeleton w="48%" h={20} /><Skeleton w="92%" h={12} /><Skeleton w="96%" h={12} /><Skeleton w="64%" h={12} /></div>
                {:else if desk.open && desk.list.length}
                    {const m = $derived(desk.open)}
                    <div class="bar">
                        <MailActions {desk} mail={m} />
                        <Button size={36} variant="ghost" class="away" aria-label="Open in Gmail" onclick={desk.browser}><Icon name="external" size={18} /></Button>
                    </div>
                    {#key m.id}
                        <div class="letter scroll-thin fade-in">
                            <h2 class={[!m.subject && "none"]} dir="auto">{title(m)}</h2>
                            <MailCode {desk} mail={m} />
                            <MailBody mail={m} />
                        </div>
                        <MailReply {desk} mail={m} />
                    {/key}
                {:else}
                    <MailQuiet {desk} />
                {/if}
            </section>
        </div>
    {/snippet}
</MailStage>

<style>
    /* Corners: option.css may not hold them. */
    .desk :global(.desk-row) {
        border-radius: var(--r-tile);
    }

    .desk :global(.dot) {
        border-radius: 999px;
    }
</style>

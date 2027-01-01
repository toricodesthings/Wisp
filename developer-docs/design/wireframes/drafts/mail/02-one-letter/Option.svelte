<script lang="ts">
    import "./icons.ts";
    import Icon from "../../../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import Search from "../../../../../../apps/desktop/src/lib/ui/primitives/Search.svelte";
    import Segmented from "../../../../../../apps/desktop/src/lib/ui/primitives/Segmented.svelte";
    import Skeleton from "../../../../../../apps/desktop/src/lib/ui/primitives/Skeleton.svelte";
    import MailActions from "../../../app-kit/MailActions.svelte";
    import MailBody from "../../../app-kit/MailBody.svelte";
    import MailCode from "../../../app-kit/MailCode.svelte";
    import MailFoot from "../../../app-kit/MailFoot.svelte";
    import MailQuiet from "../../../app-kit/MailQuiet.svelte";
    import MailReply from "../../../app-kit/MailReply.svelte";
    import MailStage from "../../../app-kit/MailStage.svelte";
    import MailWriter from "../../../app-kit/MailWriter.svelte";
    import { GLYPH, TABS, answers, title } from "../../../app-kit/mail.ts";
    import type { MailDesk } from "../../../app-kit/mail.svelte.ts";

    let finding = $state(new URLSearchParams(location.search).has("find"));

    function arrows(e: KeyboardEvent, desk: MailDesk) {
        if (e.defaultPrevented || desk.writing || (e.target as HTMLElement).matches("input, textarea")) return;
        if (e.key === "/") {
            e.preventDefault();
            finding = true;
            return;
        }
        const by = { ArrowDown: 1, ArrowRight: 1, j: 1, ArrowUp: -1, ArrowLeft: -1, k: -1 }[e.key] as 1 | -1 | undefined;
        if (!by) return;
        e.preventDefault();
        desk.step(by);
    }

    function close(desk: MailDesk) {
        finding = false;
        desk.search("");
    }

    const focus = (node: HTMLElement) => node.querySelector("input")?.focus();
</script>

<MailStage reads onkeys={arrows}>
    {#snippet page(desk)}
        {const m = $derived(desk.list.length ? desk.open : null)}
        {const under = $derived(desk.writing || desk.source === "loading" ? 0 : desk.list.length - desk.at - 1)}
        <div class="pile">
            <div class="top">
                <Button size={36} selected={finding} aria-label={finding ? "Close search" : "Search mail"} aria-keyshortcuts="/" onclick={() => (finding ? close(desk) : (finding = true))}>
                    <Icon name={finding ? "close" : "search"} size={16} />
                </Button>
                {#if finding}
                    <div class="find" {@attach focus}>
                        <Search
                            value={desk.find}
                            oninput={(e) => desk.search(e.currentTarget.value)}
                            onkeydown={(e) => {
                                if (e.key === "ArrowDown" || e.key === "Enter") e.currentTarget.blur();
                                if (e.key !== "Escape") return;
                                e.preventDefault();
                                close(desk);
                            }}
                            label="Search mail"
                            placeholder="Search all mail"
                        />
                    </div>
                {:else}
                    <Segmented items={TABS} value={desk.tab} label="Mail tabs" onchange={desk.pick} />
                {/if}
                <Button size={36} selected={desk.writing} aria-label={desk.hasDraft ? "Open your draft" : "Write a mail"} aria-keyshortcuts="C" onclick={desk.write}>
                    <Icon name={GLYPH.write} size={16} />
                </Button>
            </div>

            {#if desk.offer && !desk.writing && !desk.replying}<div class="offer"><MailCode {desk} mail={desk.offer} /></div>{/if}

            <div class={["stack", under > 0 && "more", under > 1 && "most"]}>
                {#key desk.writing ? "write" : (m?.id ?? desk.source)}
                    <section class={["letter", !desk.writing && !m && "bare", "settle"]} aria-label={desk.writing ? "New mail" : "This mail"}>
                        {#if desk.writing}
                            <div class="sheet"><MailWriter {desk} /></div>
                        {:else if desk.source === "loading"}
                            <div class="ghost"><Skeleton w="48%" h={20} /><Skeleton w="92%" h={12} /><Skeleton w="96%" h={12} /><Skeleton w="64%" h={12} /></div>
                        {:else if m}
                            <div class="read scroll-thin">
                                <div class="words">
                                <h2 class={[!m.subject && "none"]} dir="auto">
                                    {#if m.unread}<span class="dot" role="img" aria-label="Unread"></span>{/if}{title(m)}
                                </h2>
                                <MailCode {desk} mail={m} hero />
                                <MailBody mail={m} />
                                </div>
                            </div>
                            {#if desk.replying}<div class="answer"><MailReply {desk} mail={m} /></div>{/if}
                        {:else}
                            <MailQuiet {desk} />
                        {/if}
                    </section>
                {/key}
            </div>

            <MailFoot {desk} />
            {#if m && !desk.writing && desk.source !== "loading"}
                <div class="dock">
                    <Button size={36} aria-label="Previous mail" disabled={desk.at <= 0} onclick={() => desk.step(-1)}><Icon name="back" size={18} /></Button>
                    <div class="acts">
                        <MailActions {desk} mail={m} keys />
                        {#if answers(m)}<Button size="sm" variant="ghost" aria-expanded={desk.replying} aria-keyshortcuts="R" onclick={() => (desk.replying = !desk.replying)}>
                            <Icon name={GLYPH.reply} size={18} />Reply<kbd>R</kbd>
                        </Button>{/if}
                    </div>
                    <Button size={36} aria-label="Next mail" disabled={!desk.after} onclick={() => desk.step(1)}><Icon name="chevron" size={18} /></Button>
                </div>
            {/if}
        </div>
    {/snippet}
</MailStage>

<style>
    /* Corners: option.css may not hold them. */
    .pile :global(.stack.more)::before,
    .pile :global(.stack.most)::after {
        border-radius: var(--r-group);
    }

    .pile :global(.letter) {
        border-radius: var(--r-group);
    }

    .pile :global(.dot) {
        border-radius: 999px;
    }
</style>

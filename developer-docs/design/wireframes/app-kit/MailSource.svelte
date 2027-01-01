<script lang="ts">
    // Before there is mail to show: not connected, waiting for the browser, or signed out by Gmail. Same crest as Spotify's.
    import ConnectCrest from "../../../../apps/desktop/src/lib/ui/ConnectCrest.svelte";
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import { GLYPH } from "./mail.ts";
    import type { MailDesk } from "./mail.svelte.ts";

    let { desk }: { desk: MailDesk } = $props();

    const view = $derived(
        {
            waiting: { title: "Waiting for Gmail", detail: "Finish signing in in your browser" },
            expired: { title: "Gmail signed you out", detail: desk.hasDraft ? "Sign in again to see your mail. Your draft is still here." : "Sign in again to see your mail" },
        }[desk.source as string] ?? { title: "Gmail", detail: "Read, answer and clear your mail without opening a tab" },
    );
</script>

<div class="source fade-in">
    <ConnectCrest tone={desk.source === "waiting" ? "waiting" : desk.source === "expired" ? "muted" : "ready"}>
        <Icon name={GLYPH.mail} size={22} />
    </ConnectCrest>
    <div class="words" role="status">
        <b>{view.title}</b>
        <span>{view.detail}</span>
    </div>
    <div class="acts">
        {#if desk.source === "waiting"}
            <Button size="md" onclick={desk.finish}><Icon name="external" size={16} />Reopen browser</Button>
            <Button size="md" variant="ghost" onclick={() => (desk.source = "out")}>Cancel</Button>
        {:else}
            <Button size="lg" variant="lit" onclick={desk.connect}>{desk.source === "expired" ? "Sign in again" : "Connect Gmail"}</Button>
        {/if}
    </div>
    {#if desk.source === "out"}
        <p>Your sign-in stays in Windows Credential Manager. Mail is never saved to disk.</p>
    {/if}
</div>

<style>
    .source {
        display: grid;
        justify-items: center;
        padding: 8px 0 24px;
        text-align: center;
    }

    .words {
        display: grid;
        gap: 8px;
        margin-top: 8px;
        font-size: var(--t-sm);
        line-height: 1.43;
        color: var(--ink-muted);
    }

    b {
        font: 550 var(--t-lg)/1.2 var(--font-display);
        color: var(--ink);
    }

    .acts {
        display: flex;
        gap: 8px;
        margin-top: 24px;
    }

    p {
        margin: 16px 0 0;
        font-size: var(--t-xs);
        line-height: 1.5;
        color: var(--ink-muted);
    }
</style>

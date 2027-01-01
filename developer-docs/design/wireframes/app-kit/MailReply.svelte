<script lang="ts">
    // One line, Enter sends: the notice card's reply, plus a way out when one line isn't enough.
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import TextField from "../../../../apps/desktop/src/lib/ui/primitives/TextField.svelte";
    import { answers, first, others, sender, type Mail } from "./mail.ts";
    import type { MailDesk } from "./mail.svelte.ts";

    let { desk, mail }: { desk: MailDesk; mail: Mail } = $props();
    const text = $derived((desk.replies[mail.id] ?? "").trim());
    const to = $derived(desk.everyone ? "everyone" : first(sender(mail)));

    function focus(form: HTMLFormElement) {
        if (desk.replying) form.querySelector("input")?.focus();
    }
</script>

{#if answers(mail)}
<form
    class="mail-reply"
    onsubmit={(e) => {
        e.preventDefault();
        if (!text) return;
        desk.reply(mail);
        // Sent: the keys go back to the mail.
        e.currentTarget.querySelector("input")?.blur();
    }}
    {@attach focus}
>
    {#if others(mail).length > 1}
        <Button size="chip" selected={desk.everyone} aria-pressed={desk.everyone} onclick={() => (desk.everyone = !desk.everyone)}>Reply all</Button>
    {/if}
    <TextField
        class="mail-reply-input"
        dir="auto"
        bind:value={() => desk.replies[mail.id] ?? "", (v) => (desk.replies[mail.id] = v)}
        placeholder="Reply to {to}"
        aria-label="Reply to {to}"
        autocomplete="off"
    />
    <Button size={28} variant="ghost" aria-label="Write a longer reply" onclick={() => desk.grow(mail)}><Icon name="expand" size={16} /></Button>
    <Button size={28} variant={text ? "lit" : "control"} type="submit" aria-label="Send reply" disabled={!text || desk.offline}>
        <Icon name="send" size={18} />
    </Button>
</form>
{/if}

<style>
    .mail-reply {
        display: flex;
        flex: none;
        align-items: center;
        gap: 4px;
        min-height: 40px;
        padding: 0 6px;
        border-radius: 999px;
        background: var(--item);
        box-shadow: inset 0 0 0 1px var(--glass-edge);
    }

    :global(.text-field.mail-reply-input) {
        flex: 1;
        min-width: 0;
        height: 40px;
        padding: 0 10px;
        border: 0;
        background: transparent;
        font: 400 var(--t-sm)/1.4 var(--font-sans);
        color: var(--ink);
        caret-color: var(--accent);
    }

    .mail-reply:has(:global(.mail-reply-input:focus-visible)) {
        outline: 2px solid var(--focus-ring);
        outline-offset: 2px;
    }

    :global(.text-field.mail-reply-input:focus-visible) {
        outline: none;
    }

    :global(.text-field.mail-reply-input)::placeholder {
        color: var(--ink-muted);
    }
</style>

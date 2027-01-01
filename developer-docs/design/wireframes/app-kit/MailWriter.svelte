<script lang="ts">
    // The composer: who, what, words, send. Anything richer is finished in Gmail.
    import { untrack } from "svelte";
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import TextField from "../../../../apps/desktop/src/lib/ui/primitives/TextField.svelte";
    import type { MailDesk } from "./mail.svelte.ts";

    let { desk }: { desk: MailDesk } = $props();

    function focus(form: HTMLFormElement) {
        (untrack(() => desk.draft.to) ? form.querySelector("textarea") : form.querySelector("input"))?.focus();
    }
</script>

<form
    class="writer"
    aria-label="New mail"
    onsubmit={(e) => e.preventDefault()}
    {@attach focus}
>
    <label>
        <span>To</span>
        <TextField class="mail-field" bind:value={desk.draft.to} oninput={() => (desk.fault = "")} autocomplete="off" aria-invalid={!!desk.fault} aria-describedby="to-fault" />
        <small id="to-fault" role="alert">{desk.fault}</small>
    </label>
    <label>
        <span>Subject</span>
        <TextField class="mail-field" dir="auto" bind:value={desk.draft.subject} autocomplete="off" />
    </label>
    <textarea class="scroll-thin" dir="auto" bind:value={desk.draft.text} aria-label="Message" placeholder="Write your mail"></textarea>
    <footer>
        <div>
            <Button size={36} variant="ghost" aria-label="Discard draft" onclick={desk.discard}><Icon name="trash" size={18} /></Button>
            <Button size="sm" variant="ghost" onclick={desk.browser}><Icon name="external" size={16} />Finish in Gmail</Button>
        </div>
        <div>
            <Button size="sm" onclick={desk.back}>Close</Button>
            <Button size="sm" variant="lit" aria-keyshortcuts="Control+Enter" disabled={desk.offline} onclick={desk.send}>Send</Button>
        </div>
    </footer>
</form>

<style>
    .writer {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        gap: 8px;
    }

    label {
        display: flex;
        flex: none;
        align-items: center;
        gap: 12px;
        min-height: 40px;
        padding: 0 12px;
        border-radius: var(--r-tile);
        background: var(--item);
        font-size: var(--t-sm);
        color: var(--ink-muted);
        cursor: text;
    }

    :global(.text-field.mail-field) {
        flex: 1;
        min-width: 0;
        height: 40px;
        border: 0;
        background: transparent;
        font: 400 var(--t-sm)/1.4 var(--font-sans);
        color: var(--ink);
        caret-color: var(--accent);
    }

    small {
        flex: none;
        font-size: var(--t-xs);
        color: var(--ink);
    }

    textarea {
        flex: 1;
        min-height: 72px;
        padding: 4px 2px;
        border: 0;
        background: transparent;
        resize: none;
        font: 400 var(--t-sm)/1.6 var(--font-sans);
        color: var(--ink);
        caret-color: var(--accent);
    }

    textarea:focus-visible {
        border-radius: var(--r-tile);
        outline: 2px solid var(--focus-ring);
    }

    textarea::placeholder {
        color: var(--ink-muted);
    }

    footer,
    footer div {
        display: flex;
        flex: none;
        align-items: center;
        gap: 8px;
    }

    footer {
        justify-content: space-between;
    }
</style>

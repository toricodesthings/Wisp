<script lang="ts">
    // A sign-in code, lifted out of its mail: copied in one click, without the spaces.
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import type { Mail } from "./mail.ts";
    import type { MailDesk } from "./mail.svelte.ts";

    type Props = { desk: MailDesk; mail: Mail; hero?: boolean };
    let { desk, mail, hero = false }: Props = $props();
    const copied = $derived(desk.copied === mail.id);
</script>

{#if mail.code}
    <div class={["mail-code", hero && "hero"]}>
        {#if !hero}<span class="from"><Icon name="key" size={18} />{mail.code.service} code</span>{/if}
        <span class="digits display">{mail.code.value}</span>
        <Button size={hero ? "md" : "sm"} variant={hero ? "lit" : "control"} aria-label="Copy the code from {mail.code.service}" onclick={() => desk.copy(mail)}>
            <Icon name={copied ? "check" : "copy"} size={16} />{copied ? "Copied" : "Copy"}
        </Button>
    </div>
{/if}

<style>
    .mail-code {
        display: flex;
        flex: none;
        align-items: center;
        gap: 16px;
        padding: 8px 8px 8px 16px;
        border-radius: var(--r-row);
        background: var(--accent-soft);
    }

    .from {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        font-size: var(--t-sm);
        color: var(--ink-soft);
    }

    .digits {
        margin-left: auto;
        font-size: var(--t-lead);
        font-weight: 550;
        letter-spacing: 0.04em;
        white-space: nowrap;
        color: var(--ink);
        user-select: text;
    }

    .hero {
        flex-direction: column;
        padding: 16px;
        background: none;
    }

    .hero .digits {
        margin: 0;
        font-size: var(--t-2xl);
    }
</style>

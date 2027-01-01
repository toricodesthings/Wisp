<script lang="ts">
    // The four ways to clear or keep a mail, always in Gmail's order.
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import { GLYPH, type Mail } from "./mail.ts";
    import type { MailDesk } from "./mail.svelte.ts";

    type Props = { desk: MailDesk; mail: Mail; size?: number; keys?: boolean; tabbable?: boolean; oncleared?: () => void };
    let { desk, mail, size = 36, keys = false, tabbable = true, oncleared }: Props = $props();

    const acts = $derived([
        { label: "Archive", icon: GLYPH.archive, key: "E", run: desk.archive },
        { label: "Trash", icon: "trash" as const, key: "Del", run: desk.trash },
        { label: mail.unread ? "Mark read" : "Mark unread", icon: mail.unread ? GLYPH.read : GLYPH.mail, key: "U", run: desk.flip },
        { label: "Star", icon: mail.star ? GLYPH.starred : GLYPH.star, key: "S", run: desk.star, on: mail.star },
    ]);
</script>

{#each acts as a (a.key)}
    <Button
        size={keys ? "sm" : size}
        variant="ghost"
        class={["mail-act", a.on && "on"]}
        disabled={desk.offline}
        aria-label={a.label}
        aria-keyshortcuts={a.key === "Del" ? "Delete" : a.key}
        aria-pressed={a.on === undefined ? undefined : a.on}
        tabindex={tabbable ? undefined : -1}
        onclick={() => {
            a.run(mail);
            if (a.key === "E" || a.key === "Del") oncleared?.();
        }}
    >
        <Icon name={a.icon} size={18} />
        {#if keys}{a.label}<kbd>{a.key}</kbd>{/if}
    </Button>
{/each}

<style>
    :global(.btn.mail-act:disabled) {
        opacity: 0.4;
    }

    :global(.btn.mail-act)::after {
        content: none;
    }
</style>

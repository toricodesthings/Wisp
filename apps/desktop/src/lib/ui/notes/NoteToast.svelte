<script lang="ts">
    import type { NoteToastState } from "../../modules/notesEngine.ts";
    import Button from "../primitives/Button.svelte";

    type Props = {
        toast: NoteToastState | null;
        onundo: () => void;
    };

    let { toast, onundo }: Props = $props();
</script>

{#if toast}
    <div class="toast float" role="status">
        {#if toast.kind === "undo"}
            <span class="msg">Deleted “{toast.title}”</span>
            <Button variant="control" size="sm" onclick={onundo}>Undo</Button>
        {:else}
            <span class="msg">{toast.text}</span>
            {#if toast.actionLabel && toast.onAction}
                <Button variant="control" size="sm" onclick={toast.onAction}>{toast.actionLabel}</Button>
            {/if}
        {/if}
    </div>
{/if}

<style>
    .toast {
        position: absolute;
        z-index: var(--layer-menu);
        left: 0;
        bottom: 52px;
        display: inline-flex;
        align-items: center;
        gap: 12px;
        height: 40px;
        padding: 0 5px 0 14px;
        border-radius: 999px;
        font: 400 var(--t-sm)/1 var(--font-sans);
        color: var(--ink);
        white-space: nowrap;
    }

    .msg {
        max-width: 220px;
        overflow: hidden;
        text-overflow: ellipsis;
    }
</style>

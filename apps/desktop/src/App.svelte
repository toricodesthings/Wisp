<script lang="ts">
    import Island from "./lib/island/Island.svelte";
    import { createLogger } from "./lib/log";
    import Button from "./lib/ui/primitives/Button.svelte";

    const uiLog = createLogger("ui");
</script>

<svelte:boundary onerror={(err) => uiLog.error("Unhandled render error", err, { kind: "runtime" })}>
    <Island />
    {#snippet failed(_error, reset)}
        <div class="glass fallback" role="alert">
            <span class="label">Something went wrong</span>
            <Button size="chip" onclick={reset}>Reload</Button>
        </div>
    {/snippet}
</svelte:boundary>

<style>
    .fallback {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 8px 14px;
        border-radius: 999px;
        color: var(--ink);
        font: 500 12px/1 var(--font-sans);
    }

    .label {
        color: var(--ink-soft);
    }
</style>

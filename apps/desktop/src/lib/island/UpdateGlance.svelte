<script lang="ts">
    type Props = { progress: number };
    let { progress }: Props = $props();
</script>

<progress class="update-bar" value={progress} aria-label="Update progress"></progress>

<style>
    .update-bar {
        position: absolute;
        top: 0;
        width: calc(100% - 48px);
        height: 4px;
        border: 0;
        border-radius: 0 0 999px 999px;
        overflow: hidden;
        appearance: none;
        background: var(--item);
    }

    .update-bar::-webkit-progress-bar {
        background: var(--item);
    }

    .update-bar::-webkit-progress-value {
        border-radius: 999px;
        background: var(--accent);
        transition: width 240ms var(--ease-fold);
    }

    @media (prefers-reduced-motion: reduce) {
        .update-bar::-webkit-progress-value {
            transition: var(--still);
        }
    }

    :global(:root[data-calm="true"]) .update-bar::-webkit-progress-value {
        transition: var(--still);
    }
</style>

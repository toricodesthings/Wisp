<script lang="ts">
    import { inkVar, type NoteMeta } from "../../modules/notes.ts";
    import Segmented from "../primitives/Segmented.svelte";

    type Props = {
        notes: readonly NoteMeta[];
        openId: string;
        onopen: (id: string) => void;
    };

    let { notes, openId, onopen }: Props = $props();

    const items = $derived(
        notes.map((n) => ({
            id: n.id,
            label: n.title || "Untitled",
            dot: inkVar(n.ink),
        })),
    );
</script>

{#if items.length > 0}
    <Segmented {items} value={openId} label="Recent notes" onchange={onopen} />
{/if}

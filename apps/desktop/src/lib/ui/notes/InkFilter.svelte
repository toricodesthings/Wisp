<script lang="ts">
    import { INKS, inkLabel, inkVar, type Ink } from "../../modules/notes.ts";
    import Segmented from "../primitives/Segmented.svelte";

    type Props = {
        value: Ink | "all";
        inks: Partial<Record<Ink, string>>;
        onchange: (ink: Ink | "all") => void;
    };

    let { value, inks, onchange }: Props = $props();

    const items = $derived([
        { id: "all" as const, label: "All" },
        ...INKS.map((k) => ({ id: k, label: inkLabel(inks, k), swatch: inkVar(k) })),
    ]);
</script>

<Segmented {items} {value} label="Filter by ink" {onchange} />

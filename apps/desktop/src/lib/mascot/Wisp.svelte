<script lang="ts">
    import { untrack } from "svelte";
    import { createWisp, type Wisp } from "./wisp.ts";
    import type { EmotionName, Lod, Mode, TintName } from "./rig.ts";

    type Props = { emotion?: EmotionName; mode?: Mode; tint?: TintName; lod?: Lod; follow?: boolean; class?: string };
    let {
        emotion = "neutral",
        mode = "dark",
        tint = "lantern",
        lod = "full",
        follow = true,
        class: className = "",
    }: Props = $props();

    let el = $state<HTMLDivElement>();
    let wisp = $state.raw<Wisp>();

    $effect(() => {
        if (!el) return;
        const w = createWisp(
            el,
            untrack(() => ({ mode, tint, lod, follow })),
        );
        wisp = w;
        return () => w.destroy();
    });
    $effect(() => wisp?.set({ mode, tint, lod, follow }));
    $effect(() => wisp?.setEmotion(emotion));
</script>

<div bind:this={el} class={className}></div>

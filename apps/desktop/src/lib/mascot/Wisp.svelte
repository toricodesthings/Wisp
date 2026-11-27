<script lang="ts">
    import { untrack } from "svelte";
    import { createWisp, type Wisp } from "./wisp.ts";
    import type { EmotionName, Lod, Mode, TintName } from "./rig.ts";

    type Props = {
        emotion?: EmotionName;
        mode?: Mode;
        tint?: TintName;
        lod?: Lod;
        follow?: boolean;
        calm?: boolean;
        class?: string;
    };
    let {
        emotion = "neutral",
        mode = "dark",
        tint = "lantern",
        lod = "full",
        follow = true,
        calm = undefined,
        class: className = "",
    }: Props = $props();

    let el = $state<HTMLDivElement>();
    let wisp = $state.raw<Wisp>();

    export function look(x: number | null, y = 0) {
        wisp?.look(x, y);
    }

    export function blink() {
        wisp?.blink();
    }

    $effect(() => {
        if (!el) return;
        const w = createWisp(
            el,
            untrack(() => ({ mode, tint, lod, follow, calm })),
        );
        wisp = w;
        return () => w.destroy();
    });
    $effect(() => wisp?.set({ mode, tint, lod, follow, calm }));
    $effect(() => wisp?.setEmotion(emotion));
</script>

<div bind:this={el} class={className}></div>

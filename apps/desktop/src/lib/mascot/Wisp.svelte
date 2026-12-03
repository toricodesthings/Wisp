<script lang="ts">
    import { untrack } from "svelte";
    import { createWisp, type Wisp } from "./wisp.ts";
    import type { Face } from "./face.ts";
    import type { EmotionName, Lod, Mode, TintName } from "./rig.ts";

    type Props = {
        emotion?: EmotionName;
        mode?: Mode;
        tint?: TintName;
        lod?: Lod;
        follow?: boolean;
        calm?: boolean;
        dozed?: boolean;
        paused?: boolean;
        base?: Face;
        class?: string;
    };
    let {
        emotion = "neutral",
        mode = "dark",
        tint = "lantern",
        lod = "full",
        follow = true,
        calm = undefined,
        dozed = false,
        paused = false,
        base = {},
        class: className = "",
    }: Props = $props();

    let wisp = $state.raw<Wisp>();

    export function look(x: number | null, y = 0) {
        wisp?.look(x, y);
    }

    export function blink() {
        wisp?.blink();
    }

    export function perk() {
        wisp?.perk();
    }

    function mount(el: HTMLDivElement) {
        const w = createWisp(
            el,
            untrack(() => ({ mode, tint, lod, follow, calm, dozed, paused, base: $state.snapshot(base) })),
        );
        wisp = w;
        return () => w.destroy();
    }
    function update() {
        wisp?.set({ mode, tint, lod, follow, calm, dozed, paused, base: $state.snapshot(base) });
    }
    function express() {
        wisp?.setEmotion(emotion);
    }
</script>

<div class={className} {@attach mount} {@attach update} {@attach express}></div>

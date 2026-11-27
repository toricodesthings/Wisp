<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import Wisp from "../mascot/Wisp.svelte";
    import { fitWindow } from "../platform/window.ts";
    import { NOTCH, OPEN } from "./notch.ts";

    const light = new MediaQuery("(prefers-color-scheme: light)");
    let open = $state(false);
    const size = $derived(open ? OPEN : NOTCH);
</script>

<div
    class={["glass flex flex-col items-center overflow-hidden", open ? "rounded-b-[28px]" : "rounded-b-[14px]"]}
    style:width="{size.width}px"
    style:height="{size.height}px"
    {@attach fitWindow}
>
    <button
        class="grid shrink-0 cursor-pointer place-items-center rounded-b-[14px] outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-(--glass-rim)"
        style:width="{NOTCH.width}px"
        style:height="{NOTCH.height}px"
        aria-label={open ? "Close Wisp" : "Open Wisp"}
        aria-expanded={open}
        onclick={() => (open = !open)}
    >
        <Wisp lod="rest" mode={light.current ? "day" : "dark"} class="h-full" />
    </button>
</div>

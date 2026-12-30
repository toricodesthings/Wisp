<script lang="ts">
    import type { Snippet } from "svelte";
    import { arrive, leave } from "./appear.ts";

    type Props = { onwing: (width: number) => void; left: Snippet; right: Snippet };
    let { onwing, left, right }: Props = $props();

    function measure(el: HTMLElement) {
        const fits = [...el.querySelectorAll<HTMLElement>(".fit")];
        const update = () => onwing(Math.max(...fits.map((fit) => fit.offsetWidth)));
        update();
        const ro = new ResizeObserver(update);
        fits.forEach((fit) => ro.observe(fit));
        return () => ro.disconnect();
    }
</script>

<div class="wings" in:arrive|global out:leave|global {@attach measure}>
    <span class="fit">{@render left()}</span>
    <span class="fit">{@render right()}</span>
</div>

<style>
    .wings {
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% 0;
        width: max-content;
        height: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        column-gap: 96px;
        place-items: center;
        pointer-events: none;
    }

    .fit {
        display: grid;
        place-items: center;
        white-space: nowrap;
        font-size: var(--t-lead);
        font-weight: 500;
        font-variant-numeric: tabular-nums;
    }
</style>

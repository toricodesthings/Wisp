<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";

    type Props = {
        variant?: "sanctuary" | "ribbon";
    };
    let { variant = "sanctuary" }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const uid = $props.id();
    const isDay = $derived(light.current);
    const ribbon = $derived(variant === "ribbon");

    const spec = $derived(
        ribbon
            ? {
                  viewBox: "0 0 204 26",
                  sd: 2,
                  stopEdge: ".25",
                  stopEdgeEnd: ".75",
                  lunarOp: isDay ? 0.3 : 0.34,
                  accentOp: isDay ? 0.45 : 0.56,
                  fillOp: isDay ? 0.1 : 0.14,
                  botOp: ".55",
                  midOp: ".42",
                  midSw: ".9",
                  area: "M0,13 C42,13 68,5 102,5 C136,5 162,13 204,13 C162,13 136,21 102,21 C68,21 42,13 0,13 Z",
                  top: "M0,13 C44,13 70,5.5 102,5.5 C134,5.5 160,13 204,13",
                  bot: "M0,13 C44,13 70,20.5 102,20.5 C134,20.5 160,13 204,13",
                  mid: "M18,13 C58,8.5 76,17.5 102,13 C128,8.5 146,17.5 186,13",
              }
            : {
                  viewBox: "0 0 632 68",
                  sd: 2.2,
                  stopEdge: ".24",
                  stopEdgeEnd: ".76",
                  lunarOp: isDay ? 0.18 : 0.2,
                  accentOp: isDay ? 0.28 : 0.34,
                  fillOp: isDay ? 0.05 : 0.06,
                  botOp: ".5",
                  midOp: ".35",
                  midSw: "1",
                  area: "M0,34 C112,34 196,10 316,10 C436,10 520,34 632,34 C520,34 436,58 316,58 C196,58 112,34 0,34 Z",
                  top: "M0,34 C118,34 202,11 316,11 C430,11 514,34 632,34",
                  bot: "M0,34 C118,34 202,57 316,57 C430,57 514,34 632,34",
                  mid: "M36,34 C154,23 230,45 316,34 C402,23 478,45 596,34",
              },
    );
</script>

<svg class={ribbon ? "slumber-ribbon" : "slumber-svg"} viewBox={spec.viewBox} aria-hidden="true">
    <defs>
        <radialGradient id="sl-g-{uid}">
            <stop offset="0" stop-color="var(--accent)" stop-opacity="0.7" />
            <stop offset="1" stop-color="var(--accent)" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="sl-a-{uid}" x1="0" x2="1">
            <stop offset="0" stop-color="var(--accent)" stop-opacity="0" />
            <stop offset={spec.stopEdge} stop-color="var(--lunar)" stop-opacity={spec.lunarOp} />
            <stop offset=".5" stop-color="var(--accent)" stop-opacity={spec.accentOp} />
            <stop offset={spec.stopEdgeEnd} stop-color="var(--lunar)" stop-opacity={spec.lunarOp} />
            <stop offset="1" stop-color="var(--accent)" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="sl-f-{uid}" x1="0" x2="1">
            <stop offset="0" stop-color="var(--accent)" stop-opacity="0" />
            <stop offset=".5" stop-color="var(--accent)" stop-opacity={spec.fillOp} />
            <stop offset="1" stop-color="var(--accent)" stop-opacity="0" />
        </linearGradient>
    </defs>
    <path d={spec.area} fill="url(#sl-f-{uid})" />
    <path d={spec.top} fill="none" stroke="url(#sl-a-{uid})" stroke-width="1.25" stroke-linecap="round" />
    <path
        d={spec.bot}
        fill="none"
        stroke="url(#sl-a-{uid})"
        stroke-opacity={spec.botOp}
        stroke-width="1"
        stroke-linecap="round"
    />
    <path
        d={spec.mid}
        fill="none"
        stroke="url(#sl-a-{uid})"
        stroke-opacity={spec.midOp}
        stroke-width={spec.midSw}
        stroke-linecap="round"
    />
    {#if ribbon}
        <circle cx="102" cy="13" r="6" fill="url(#sl-g-{uid})" opacity=".85" />
        <circle cx="102" cy="13" r="1.4" fill="var(--accent)" />
        <circle cx="66" cy="9.5" r="1.1" fill="var(--lunar)" opacity=".7" />
        <circle cx="140" cy="16.5" r="1.1" fill="var(--accent)" opacity=".65" />
    {:else}
        <circle cx="176" cy="23" r="5" fill="url(#sl-g-{uid})" opacity=".65" />
        <circle cx="176" cy="23" r="1.1" fill="var(--accent)" opacity=".72" />
        <circle cx="462" cy="25" r="5.2" fill="url(#sl-g-{uid})" opacity=".6" />
        <circle cx="462" cy="25" r="1.1" fill="var(--accent)" opacity=".68" />
        <circle cx="132" cy="43" r="1" fill="var(--lunar)" opacity=".5" />
        <circle cx="504" cy="41" r="1" fill="var(--lunar)" opacity=".45" />
    {/if}
</svg>

<style>
    .slumber-ribbon {
        display: block;
        width: 204px;
        height: 26px;
        overflow: visible;
    }

    .slumber-svg {
        position: absolute;
        left: 50%;
        top: 50%;
        translate: -50% -50%;
        width: 632px;
        height: 68px;
        pointer-events: none;
        z-index: 0;
        overflow: visible;
    }
</style>

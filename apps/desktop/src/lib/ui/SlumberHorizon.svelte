<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const uid = $props.id();
    const isDay = $derived(light.current);
</script>

<svg class="slumber-svg" viewBox="0 0 632 68" aria-hidden="true">
    <defs>
        <filter id="sl-{uid}" x="-90%" y="-90%" width="280%" height="280%">
            <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <linearGradient id="sl-a-{uid}" x1="0" x2="1">
            <stop offset="0" stop-color="var(--accent)" stop-opacity="0" />
            <stop offset=".24" stop-color="var(--lunar)" stop-opacity={isDay ? 0.18 : 0.2} />
            <stop offset=".5" stop-color="var(--accent)" stop-opacity={isDay ? 0.28 : 0.34} />
            <stop offset=".76" stop-color="var(--lunar)" stop-opacity={isDay ? 0.18 : 0.2} />
            <stop offset="1" stop-color="var(--accent)" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="sl-f-{uid}" x1="0" x2="1">
            <stop offset="0" stop-color="var(--accent)" stop-opacity="0" />
            <stop offset=".5" stop-color="var(--accent)" stop-opacity={isDay ? 0.05 : 0.06} />
            <stop offset="1" stop-color="var(--accent)" stop-opacity="0" />
        </linearGradient>
    </defs>
    <path
        d="M0,34 C112,34 196,10 316,10 C436,10 520,34 632,34 C520,34 436,58 316,58 C196,58 112,34 0,34 Z"
        fill="url(#sl-f-{uid})"
    />
    <path
        d="M0,34 C118,34 202,11 316,11 C430,11 514,34 632,34"
        fill="none"
        stroke="url(#sl-a-{uid})"
        stroke-width="1.25"
        stroke-linecap="round"
    />
    <path
        d="M0,34 C118,34 202,57 316,57 C430,57 514,34 632,34"
        fill="none"
        stroke="url(#sl-a-{uid})"
        stroke-opacity=".5"
        stroke-width="1"
        stroke-linecap="round"
    />
    <path
        d="M36,34 C154,23 230,45 316,34 C402,23 478,45 596,34"
        fill="none"
        stroke="url(#sl-a-{uid})"
        stroke-opacity=".35"
        stroke-width="1"
        stroke-linecap="round"
    />
    <circle cx="176" cy="23" r="1.4" fill="var(--accent)" opacity=".5" filter="url(#sl-{uid})" />
    <circle cx="176" cy="23" r="1.1" fill="var(--accent)" opacity=".72" />
    <circle cx="462" cy="25" r="1.5" fill="var(--accent)" opacity=".45" filter="url(#sl-{uid})" />
    <circle cx="462" cy="25" r="1.1" fill="var(--accent)" opacity=".68" />
    <circle cx="132" cy="43" r="1" fill="var(--lunar)" opacity=".5" />
    <circle cx="504" cy="41" r="1" fill="var(--lunar)" opacity=".45" />
</svg>

<style>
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

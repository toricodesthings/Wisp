<script lang="ts">
    type Props = { pct: number };
    let { pct }: Props = $props();
    const id = $props.id();
    const CHIPS = 8;
    const X0 = 10;
    const PITCH = 21.5;
    const SPAN = CHIPS * PITCH - 4.5;
    const contacts = Array.from({ length: 30 }, (_, i) => 9 + i * 5.7).filter((x) => x < 118 || x > 126);
</script>

<svg
    class="stick"
    width="160"
    height="65"
    viewBox="0 0 188 76"
    role="meter"
    aria-label="Memory in use"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(pct)}
>
    <defs>
        <linearGradient id="{id}-board" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color="var(--ink)" stop-opacity=".16" />
            <stop offset="1" stop-color="var(--ink)" stop-opacity=".06" />
        </linearGradient>
        <clipPath id="{id}-lit"><rect class="lit-clip" x={X0} y="0" width={(SPAN * pct) / 100} height="76" /></clipPath>
        <filter id="{id}-glow" x="-30%" y="-30%" width="160%" height="160%"
            ><feGaussianBlur stdDeviation="2.6" /></filter
        >
        <g id="{id}-chips">
            {#each { length: CHIPS } as _, i (i)}
                <rect x={X0 + i * PITCH} y="13" width="17" height="30" rx="2.5" />
            {/each}
        </g>
        <g id="{id}-marks">
            {#each { length: CHIPS } as _, i (i)}
                <circle cx={X0 + i * PITCH + 3.8} cy="17.8" r="1.3" />
                <rect x={X0 + i * PITCH + 3} y="27" width="11" height="1.8" rx=".9" />
                <rect x={X0 + i * PITCH + 3} y="32" width="7" height="1.8" rx=".9" />
            {/each}
        </g>
    </defs>

    <path
        d="M3 6a3 3 0 0 1 3-3h176a3 3 0 0 1 3 3v53H129a5 5 0 0 1-10 0H3Z"
        fill="url(#{id}-board)"
        stroke="var(--ink)"
        stroke-opacity=".16"
    />
    {#each contacts as x (x)}
        <rect {x} y="62" width="3.4" height="9" rx="1" fill="var(--ink)" fill-opacity=".42" />
    {/each}

    {#each { length: 7 } as _, i (i)}
        <rect x={13 + i * 21.5} y="49" width="5" height="3" rx=".8" fill="var(--ink)" fill-opacity=".22" />
    {/each}

    <use href="#{id}-chips" fill="var(--track)" stroke="var(--ink)" stroke-opacity=".14" />
    <use href="#{id}-marks" fill="var(--ink)" fill-opacity=".22" />
    <g clip-path="url(#{id}-lit)">
        <use href="#{id}-chips" fill="var(--accent)" filter="url(#{id}-glow)" opacity=".55" />
        <use href="#{id}-chips" fill="var(--accent)" />
        <use href="#{id}-marks" fill="var(--glass-fallback)" fill-opacity=".4" />
    </g>
</svg>

<style>
    .stick {
        display: block;
    }

    .lit-clip {
        transition: width 400ms var(--ease-fold);
    }

    @media (prefers-reduced-motion: reduce) {
        .lit-clip {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .lit-clip {
        transition-duration: 1ms;
    }
</style>

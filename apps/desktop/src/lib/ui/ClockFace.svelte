<script lang="ts">
    type Props = {
        size?: number;
        h: number;
        m: number;
        s: number;
        numerals?: boolean;
    };
    let { size = 102, h, m, s, numerals = true }: Props = $props();

    const polar = (deg: number, r: number): [number, number] => {
        const a = ((deg - 90) * Math.PI) / 180;
        return [+(r * Math.cos(a)).toFixed(2), +(r * Math.sin(a)).toFixed(2)];
    };

    const hand = (deg: number, len: number, tail: number) => {
        const [x1, y1] = polar(deg + 180, tail);
        const [x2, y2] = polar(deg, len);
        return { x1, y1, x2, y2 };
    };

    const [starX, starY] = polar(0, 80);
    const STAR_R = 6.5;
    const STAR_PATH = `M${starX} ${starY - STAR_R}Q${starX} ${starY} ${starX + STAR_R} ${starY}Q${starX} ${starY} ${starX} ${starY + STAR_R}Q${starX} ${starY} ${starX - STAR_R} ${starY}Q${starX} ${starY} ${starX} ${starY - STAR_R}Z`;

    const TICKS = Array.from({ length: 59 }, (_, idx) => {
        const i = idx + 1;
        const major = i % 5 === 0;
        const [x, y] = polar(i * 6, major ? 80 : 84);
        return { i, x, y, major, r: major ? (i % 15 === 0 ? 3 : 2.1) : 0.9 };
    });

    const NUMERALS = [3, 6, 9].map((n) => {
        const [x, y] = polar(n * 30, 62);
        return { n, x, y: y + 5 };
    });

    const hourHand = $derived(hand((h % 12) * 30 + m * 0.5, 44, 8));
    const minuteHand = $derived(hand(m * 6 + s * 0.1, 70, 10));
    const secondHand = $derived(hand(s * 6, 76, 18));
</script>

<svg class="face" width={size} height={size} viewBox="-100 -100 200 200" aria-hidden="true">
    <path d={STAR_PATH} fill="var(--accent)" />
    {#each TICKS as t (t.i)}
        <circle
            cx={t.x}
            cy={t.y}
            r={t.r}
            fill={t.major ? "var(--ink-soft)" : "var(--ink-muted)"}
            opacity={t.major ? 1 : 0.55}
        />
    {/each}
    {#if numerals}
        {#each NUMERALS as num (num.n)}
            <text x={num.x} y={num.y} text-anchor="middle" class="num-face">{num.n}</text>
        {/each}
    {/if}
    <line
        x1={hourHand.x1}
        y1={hourHand.y1}
        x2={hourHand.x2}
        y2={hourHand.y2}
        stroke="var(--ink)"
        stroke-width="6"
        stroke-linecap="round"
    />
    <line
        x1={minuteHand.x1}
        y1={minuteHand.y1}
        x2={minuteHand.x2}
        y2={minuteHand.y2}
        stroke="var(--ink)"
        stroke-width="3.6"
        stroke-linecap="round"
    />
    <line
        x1={secondHand.x1}
        y1={secondHand.y1}
        x2={secondHand.x2}
        y2={secondHand.y2}
        stroke="var(--accent)"
        stroke-width="1.6"
        stroke-linecap="round"
    />
    <circle r="5.5" fill="var(--accent)" />
    <circle r="2.2" fill="var(--accent-ink)" />
</svg>

<style>
    .face {
        display: block;
        overflow: visible;
    }

    .num-face {
        font: 500 var(--t-md) var(--font-display);
        fill: var(--ink-muted);
    }
</style>

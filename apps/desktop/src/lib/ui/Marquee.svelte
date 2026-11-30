<script lang="ts">
    let { text, class: cls }: { text: string; class?: string } = $props();

    const GAP = 40;
    const SPEED = 32;
    let box = $state(0);
    let inner = $state(0);
    // The 8px padding each side lets the fade sit outside the text at rest.
    const over = $derived(inner > box - 16 + 1);
    // 70% of each loop scrolls, the rest rests at the start so the title can be read.
    const seconds = $derived((inner + GAP) / SPEED / 0.7);
</script>

<span class={["marquee", over && "run", cls]} bind:clientWidth={box}>
    {#key text}
        <span class="track" style:--shift="-{inner + GAP}px" style:--dur="{seconds}s" style:gap="{GAP}px">
            <span class="copy" bind:clientWidth={inner}>{text}</span>
            {#if over}<span class="copy" aria-hidden="true">{text}</span>{/if}
        </span>
    {/key}
</span>

<style>
    .marquee {
        display: block;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        margin-inline: -8px;
        padding-inline: 8px;
    }

    .marquee.run {
        mask-image: linear-gradient(to right, transparent, black 8px, black calc(100% - 18px), transparent);
    }

    .track {
        display: flex;
        width: max-content;
    }

    .copy {
        flex: none;
    }

    .run .track {
        animation: slide var(--dur) linear infinite;
    }

    @keyframes slide {
        0%,
        15% {
            transform: translateX(0);
        }
        85%,
        100% {
            transform: translateX(var(--shift));
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .run .track {
            animation: none;
        }
    }

    :global(:root[data-calm="true"]) .run .track {
        animation: none;
    }
</style>

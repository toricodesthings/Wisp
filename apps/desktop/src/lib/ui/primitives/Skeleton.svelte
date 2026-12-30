<script lang="ts">
    let {
        w = "100%",
        h = "0.75em",
        r = "var(--r-tile)",
    }: { w?: number | string; h?: number | string; r?: number | string } = $props();
    const px = (v: number | string) => (typeof v === "number" ? `${v}px` : v);
</script>

<span class="skeleton" style:--w={px(w)} style:--h={px(h)} style:--r={px(r)} aria-hidden="true"></span>

<style>
    .skeleton {
        position: relative;
        overflow: hidden;
        display: inline-block;
        vertical-align: middle;
        width: var(--w);
        height: var(--h);
        border-radius: var(--r);
        corner-shape: superellipse(1.3);
        background: var(--skeleton);
    }

    .skeleton::before {
        content: "";
        position: absolute;
        inset: 0;
        translate: -100% 0;
        filter: blur(4px);
        background: linear-gradient(to right, transparent 10%, var(--skeleton-glint) 50%, transparent 90%);
        animation: skeleton-sweep 2s infinite ease-out;
    }

    @keyframes skeleton-sweep {
        to {
            translate: 100% 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .skeleton::before {
            animation: none;
            display: none;
        }
    }

    :global(:root[data-calm="true"]) .skeleton::before {
        animation: none;
        display: none;
    }
</style>

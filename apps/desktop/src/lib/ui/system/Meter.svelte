<script lang="ts">
    type Props = { pct: number; tone?: "work" | "room" | "full"; thick?: boolean };
    let { pct, tone = "room", thick = false }: Props = $props();
</script>

<span
    class={["meter", tone, thick && "thick"]}
    role="meter"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(pct)}
>
    <s style:width="{pct}%"></s>
</span>

<style>
    .meter {
        position: relative;
        display: block;
        height: 6px;
        border-radius: 999px;
        background: var(--track);
        overflow: hidden;
    }

    .meter.thick {
        height: 10px;
    }

    s {
        position: absolute;
        inset: 0 auto 0 0;
        border-radius: 999px;
        background: linear-gradient(90deg, var(--sys-room-soft), var(--sys-room));
        transition: width 600ms var(--ease-fold);
    }

    .work s {
        background: linear-gradient(90deg, color-mix(in oklab, var(--accent) 34%, transparent), var(--accent));
    }

    .full s {
        background: linear-gradient(90deg, color-mix(in oklab, var(--sys-warm) 40%, transparent), var(--sys-warm));
    }

    @media (prefers-reduced-motion: reduce) {
        s {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) s {
        transition-duration: 1ms;
    }
</style>

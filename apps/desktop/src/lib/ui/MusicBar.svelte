<script lang="ts">
    import { currentPosition } from "../modules/media.ts";
    import { media } from "../modules/media.svelte.ts";
    import type { Layout } from "../settings.ts";
    import { now } from "../tick.svelte.ts";
    import { clockText } from "../time.ts";
    import BottomBar from "./BottomBar.svelte";
    import Icon from "./Icon.svelte";

    type Props = { layout: Layout };
    let { layout }: Props = $props();

    const session = $derived(media.session);
    const tickNow = $derived(now("second").getTime());
    const posMs = $derived(
        session
            ? currentPosition(session.positionMs, session.durationMs, session.updatedAt, session.playing, tickNow)
            : 0,
    );
    const elapsedText = $derived(clockText(posMs).main);
    const lengthText = $derived(clockText(session?.durationMs ?? 0).main);

    let fillEl = $state<HTMLElement>();

    $effect(() => {
        if (!fillEl || !session) return;
        const duration = session.durationMs;
        if (duration <= 0) {
            fillEl.style.transform = "scaleX(0)";
            return;
        }
        const cur = currentPosition(session.positionMs, duration, session.updatedAt, session.playing, Date.now());
        const frac = Math.min(1, Math.max(0, cur / duration));
        const anim = fillEl.animate([{ transform: `scaleX(${frac})` }, { transform: "scaleX(1)" }], {
            duration: Math.max(1, duration - cur),
            fill: "forwards",
        });
        if (!session.playing) anim.pause();
        return () => anim.cancel();
    });
</script>

{#if session}
    <BottomBar {layout} wash={media.coverColor ?? "#c98a5a"}>
        {#snippet left()}
            <div class="track">
                {#if media.coverUrl}
                    <img class="cover" src={media.coverUrl} alt="" width="40" height="40" />
                {:else}
                    <div class="cover placeholder" aria-hidden="true">
                        <Icon name="music" size={18} />
                    </div>
                {/if}
                <div class="min-w-0">
                    <div class="title truncate">{session.title}</div>
                    {#if session.artist}
                        <div class="artist truncate">{session.artist}</div>
                    {/if}
                </div>
            </div>
        {/snippet}

        {#snippet center()}
            {@const sideSize = layout === "horizon" ? 32 : 36}
            {@const playSize = layout === "horizon" ? 40 : 46}
            <button
                type="button"
                class={[layout === "horizon" ? "orb" : "control round", "transport-btn"]}
                style:width="{sideSize}px"
                style:height="{sideSize}px"
                aria-label="Previous"
                onclick={() => media.control("previous")}
            >
                <Icon name="next" size={14} class="-scale-x-100" />
            </button>
            <button
                type="button"
                class={["pill lit transport-btn"]}
                style:width="{playSize}px"
                style:height="{playSize}px"
                aria-label={session.playing ? "Pause" : "Play"}
                onclick={() => media.control("toggle")}
            >
                <Icon name={session.playing ? "pause" : "play"} size={layout === "horizon" ? 16 : 18} />
            </button>
            <button
                type="button"
                class={[layout === "horizon" ? "orb" : "control round", "transport-btn"]}
                style:width="{sideSize}px"
                style:height="{sideSize}px"
                aria-label="Next"
                onclick={() => media.control("next")}
            >
                <Icon name="next" size={14} />
            </button>
        {/snippet}

        {#snippet right()}
            <span>{elapsedText}</span>
            <div class={["prog", layout === "horizon" ? "w-[120px]" : "w-full"]} aria-hidden="true">
                <i bind:this={fillEl}></i>
            </div>
            <span class="end">{lengthText}</span>
        {/snippet}
    </BottomBar>
{/if}

<style>
    .track {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
    }

    .cover {
        width: 40px;
        height: 40px;
        flex: none;
        border-radius: 10px;
        object-fit: cover;
        box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.12);
    }

    .cover.placeholder {
        display: grid;
        place-items: center;
        color: var(--ink-soft);
        background:
            radial-gradient(70% 70% at 30% 25%, #f4c48a, transparent 70%), linear-gradient(150deg, #5b3f7a, #1e3a5c);
    }

    .title {
        font-size: 14px;
        color: var(--ink);
    }

    .artist {
        font-size: 12px;
        color: var(--ink-muted);
        margin-top: 2px;
    }

    .transport-btn {
        cursor: pointer;
        color: var(--ink);
    }

    .pill.lit.transport-btn {
        color: var(--accent-ink);
    }

    .round {
        display: grid;
        place-items: center;
        border-radius: 999px;
        flex: none;
    }

    .prog {
        position: relative;
        height: 3px;
        border-radius: 3px;
        background: var(--track);
        overflow: hidden;
    }

    .prog i {
        position: absolute;
        inset: 0;
        border-radius: 3px;
        background: var(--ink-soft);
        transform-origin: left center;
        transform: scaleX(0);
    }

    .end {
        text-align: right;
    }
</style>

<script lang="ts">
    import { currentPosition } from "../modules/media.ts";
    import { media } from "../modules/media.svelte.ts";
    import type { Layout } from "../settings.ts";
    import { now } from "../tick.svelte.ts";
    import { clockText } from "../time.ts";
    import BottomBar from "./BottomBar.svelte";
    import Icon from "./Icon.svelte";
    import Button from "./primitives/Button.svelte";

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

    function fill(el: HTMLElement) {
        if (!session) return;
        const duration = session.durationMs;
        if (duration <= 0) {
            el.style.transform = "scaleX(0)";
            return;
        }
        const cur = currentPosition(session.positionMs, duration, session.updatedAt, session.playing, Date.now());
        const frac = Math.min(1, Math.max(0, cur / duration));
        const anim = el.animate([{ transform: `scaleX(${frac})` }, { transform: "scaleX(1)" }], {
            duration: Math.max(1, duration - cur),
            fill: "forwards",
        });
        if (!session.playing) anim.pause();
        return () => anim.cancel();
    }
</script>

{#if session}
    <BottomBar {layout} wash={media.coverColor ?? "var(--cover-wash)"}>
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
            <Button size={sideSize} aria-label="Previous" onclick={() => media.control("previous")}>
                <Icon name="next" size={14} class="-scale-x-100" />
            </Button>
            <Button
                variant="lit"
                size={playSize}
                aria-label={session.playing ? "Pause" : "Play"}
                onclick={() => media.control("toggle")}
            >
                <Icon name={session.playing ? "pause" : "play"} size={layout === "horizon" ? 16 : 18} />
            </Button>
            <Button size={sideSize} aria-label="Next" onclick={() => media.control("next")}>
                <Icon name="next" size={14} />
            </Button>
        {/snippet}

        {#snippet right()}
            <span>{elapsedText}</span>
            <div class={["prog", layout]} aria-hidden="true">
                <i {@attach fill}></i>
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
        background: var(--cover-art);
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

    .prog {
        width: 100%;
        position: relative;
        height: 3px;
        border-radius: 3px;
        background: var(--track);
        overflow: hidden;
    }

    .prog.horizon {
        width: 120px;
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

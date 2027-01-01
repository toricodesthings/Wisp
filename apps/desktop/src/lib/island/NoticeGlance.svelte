<script lang="ts">
    import { notices } from "../modules/notices.svelte.ts";
    import type { Shown } from "../modules/notices.ts";
    import { replyNotice } from "../platform/notices.ts";
    import { holdFocus } from "../platform/window.ts";
    import { settings } from "../settings.svelte.ts";
    import AppIcon from "../ui/AppIcon.svelte";
    import Icon from "../ui/Icon.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Pressable from "../ui/primitives/Pressable.svelte";
    import TextField from "../ui/primitives/TextField.svelte";

    const SENT_MS = 900;

    type Props = { shown: Shown };
    let { shown }: Props = $props();

    const banner = $derived(shown.banner);
    const notice = $derived(banner.notice);
    const body = $derived(settings.noticeText ? notice.body : "");
    let sent = $state(false);
    let failed = $state(false);
    /** A focused button that vanishes would drop the keyboard and the card with it. */
    let keyboard = $state(false);
    let abandoned = 0;
    let sentTimer = 0;

    function onReplyFocus() {
        clearTimeout(abandoned);
        notices.busy("reply", true);
        holdFocus(true);
        notices.hold(notice.id);
    }

    function onReplyBlur(event: FocusEvent & { currentTarget: HTMLFormElement }) {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        holdFocus(false);
        // A half-typed reply keeps the card; an empty box hands the banner back its usual time.
        if (notices.draft.trim() || sent) return;
        // A call or alarm is Windows' to hold and end.
        if (banner.hold) return notices.busy("reply", false);
        const { id } = notice;
        // Holding the banner open was our doing, so closing it after its time is too.
        abandoned = window.setTimeout(() => notices.close(id), banner.seconds * 1000);
    }

    async function reply(event: SubmitEvent) {
        event.preventDefault();
        const text = notices.draft.trim();
        if (!text) return;
        failed = !(await replyNotice(notice.id, text));
        if (failed) return;
        sent = true;
        notices.replied();
        holdFocus(false);
        sentTimer = window.setTimeout(() => {
            sent = false;
            notices.busy("reply", false);
        }, SENT_MS);
    }

    // Keyboard focus only: a click also focuses, and must not pin the card once the pointer has gone.
    function onFocus(event: FocusEvent) {
        if (!(event.target as HTMLElement).matches(":focus-visible")) return;
        keyboard = true;
        notices.busy("focus", true);
    }

    function onBlur(event: FocusEvent & { currentTarget: HTMLElement }) {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        keyboard = false;
        notices.busy("focus", false);
    }

    const leave = () => () => {
        clearTimeout(abandoned);
        clearTimeout(sentTimer);
        holdFocus(false);
    };
</script>

<!-- A press here belongs to the card: on the glass it would open Wisp. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
    class={["wing", banner.hold && "hold"]}
    style:--hue={notice.hue ?? "var(--ink-muted)"}
    style:--ring-time="{banner.seconds}s"
    role="group"
    aria-label="Notification from {notice.app}"
    onpointerdown={(e) => e.stopPropagation()}
    onfocusin={onFocus}
    onfocusout={onBlur}
    onkeydown={(e) => e.key === "Escape" && notices.close(notice.id)}
    {@attach leave}
>
    <span class="eyeline l settle">{notice.app}</span>
    <span class="eyeline r settle">
        <span class="when">{banner.hold ? "Waiting" : "now"}{banner.more ? ` · ${banner.more} more` : ""}</span>
    </span>
    <span class="close">
        <Button
            size={28}
            variant="ghost"
            aria-label="Close notification from {notice.title}"
            onclick={() => notices.close(notice.id)}
        >
            <Icon name="close" size={18} />
        </Button>
    </span>

    <Pressable
        class="notice-open settle"
        style="--i: 1"
        aria-label="Open {notice.app}: {notice.title}"
        onclick={() => notices.open(notice.id)}
    >
        <span class="face">
            {#key notice.id}
                <svg class="glow-ring" viewBox="0 0 52 52" aria-hidden="true">
                    <circle cx="26" cy="26" r="23.5" pathLength="100" />
                </svg>
            {/key}
            <AppIcon icon={notice.icon} size={44} />
        </span>
        <span class="who">
            <span class="title">{notice.title}</span>
            {#if body}<span class="body">{body}</span>{/if}
        </span>
    </Pressable>

    {#if banner.buttons.length && (!shown.ended || keyboard)}
        <div class="acts settle" style:--i="2">
            {#each banner.buttons as label, i (i)}
                <Button
                    size="sm"
                    variant={banner.hold && i === 0 ? "lit" : "control"}
                    aria-disabled={shown.ended}
                    onclick={() => shown.ended || notices.press(notice.id, i)}
                >
                    {label}
                </Button>
            {/each}
        </div>
    {/if}
    {#if banner.reply !== null && (!shown.ended || notices.draft || sent)}
        <form class="reply settle" style:--i="2" onsubmit={reply} onfocusin={onReplyFocus} onfocusout={onReplyBlur}>
            {#if sent}
                <span class="sent" role="status">Sent to {notice.title}</span>
            {:else}
                <TextField
                    class="reply-input"
                    bind:value={notices.draft}
                    placeholder={banner.reply || "Reply"}
                    aria-label={banner.reply || "Reply"}
                    autocomplete="off"
                />
                <Button
                    size={28}
                    variant={notices.draft.trim() ? "lit" : "control"}
                    type="submit"
                    aria-label="Send"
                    disabled={!notices.draft.trim()}
                >
                    <Icon name="send" size={18} />
                </Button>
            {/if}
        </form>
        {#if failed}
            <span class="sent" role="alert">Couldn't send. Reply in the app.</span>
        {/if}
    {/if}
</div>

<style>
    .wing {
        position: relative;
        display: grid;
        gap: 12px;
        width: 100%;
        padding: 52px 24px 24px;
        isolation: isolate;
        color: var(--ink);
    }

    /* The app's colour rises from behind the picture and fades before the text ends. */
    .wing::before {
        content: "";
        position: absolute;
        inset: 0;
        z-index: -1;
        background: radial-gradient(
            70% 130% at 8% 100%,
            color-mix(in oklab, var(--hue) 30%, transparent),
            transparent 70%
        );
        pointer-events: none;
    }

    .eyeline {
        position: absolute;
        top: 22px;
        translate: 0 -50%;
        max-width: 150px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font: 500 var(--t-xs)/1.35 var(--font-sans);
        color: var(--ink-muted);
    }

    .eyeline.l {
        left: 24px;
    }

    .eyeline.r {
        right: 24px;
    }

    /* The close button takes the time's place while the pointer or keyboard is on the card. */
    .close {
        position: absolute;
        top: 22px;
        right: 16px;
        display: grid;
        translate: 0 -50%;
        opacity: 0;
        transition: opacity 160ms var(--ease-fold);
    }

    .when {
        transition: opacity 160ms var(--ease-fold);
    }

    .wing:is(:hover, :focus-within) .close {
        opacity: 1;
    }

    .wing:is(:hover, :focus-within) .when {
        opacity: 0;
    }

    .wing > :global(.pressable.notice-open) {
        display: flex;
        align-items: center;
        gap: 12px;
        justify-self: center;
        max-width: 100%;
        text-align: left;
        cursor: pointer;
        border-radius: var(--r-card);
    }

    .face {
        position: relative;
        display: grid;
        place-items: center;
        flex: none;
        width: 52px;
        height: 52px;
    }

    .glow-ring {
        position: absolute;
        inset: 0;
        rotate: -90deg;
        overflow: visible;
    }

    .glow-ring circle {
        fill: none;
        stroke: color-mix(in oklab, var(--hue) 55%, var(--ink));
        stroke-width: 2;
        stroke-linecap: round;
        stroke-dasharray: 100;
        filter: drop-shadow(0 0 4px color-mix(in oklab, var(--hue) 70%, transparent));
        animation: drain var(--ring-time) linear forwards;
    }

    .wing:is(:hover, :focus-within) .glow-ring circle {
        animation-play-state: paused;
    }

    .hold .glow-ring circle {
        animation: breathe 2.4s ease-in-out infinite;
    }

    @keyframes drain {
        to {
            stroke-dashoffset: 100;
        }
    }

    @keyframes breathe {
        50% {
            opacity: 0.45;
        }
    }

    .who {
        display: grid;
        gap: 2px;
        min-width: 0;
        overflow-wrap: anywhere;
    }

    .title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font: 550 var(--t-md)/1.375 var(--font-display);
    }

    .body {
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        line-clamp: 2;
        font-size: var(--t-sm);
        line-height: 1.43;
        color: var(--ink-soft);
    }

    .acts {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
    }

    .reply {
        position: relative;
        display: grid;
        align-items: center;
        min-height: 36px;
    }

    .reply :global(.text-field.reply-input) {
        width: 100%;
        min-width: 0;
        height: 36px;
        padding: 0 40px 0 16px;
        border: 0;
        border-radius: 999px;
        background: var(--item);
        box-shadow: inset 0 1px 0 color-mix(in oklab, white 8%, transparent);
        font: inherit;
        font-size: var(--t-sm);
        color: var(--ink);
    }

    .reply :global(.text-field.reply-input::placeholder) {
        color: var(--ink-muted);
    }

    .reply :global(.btn) {
        position: absolute;
        right: 4px;
    }

    .sent {
        justify-self: center;
        font-size: var(--t-sm);
        color: var(--ink-soft);
    }

    :global(:root[data-calm="true"]) .glow-ring circle {
        animation: none;
    }

    @media (prefers-reduced-motion: reduce) {
        .glow-ring circle,
        .hold .glow-ring circle {
            animation: none;
        }
    }
</style>

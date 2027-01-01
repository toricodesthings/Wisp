<script lang="ts">
    import { tick } from "svelte";
    import Shelf from "../island/Shelf.svelte";
    import type { PageProps } from "../island/pageProps.ts";
    import { clear, refresh, turnOn, undo } from "../modules/noticesActions.ts";
    import { notices } from "../modules/notices.svelte.ts";
    import type { Notice } from "../modules/notices.ts";
    import { ago, byApp } from "../modules/noticesCentre.ts";
    import { openNoticeSettings } from "../platform/notices.ts";
    import { settings } from "../settings.svelte.ts";
    import { now } from "../tick.svelte.ts";
    import AppIcon from "../ui/AppIcon.svelte";
    import Group from "../ui/Group.svelte";
    import Icon from "../ui/Icon.svelte";
    import Button from "../ui/primitives/Button.svelte";

    type Props = Pick<PageProps, "onnavigate" | "onlook"> & { onclose: () => void };
    let { onnavigate, onlook, onclose }: Props = $props();

    const layout = $derived(settings.layout);
    const groups = $derived(byApp(notices.items));
    const clock = $derived(now("minute").getTime());
    const cleared = $derived(notices.pending.length);

    const offer = $derived.by(() => {
        if (notices.access === "unsupported") return { title: "Notifications need Windows for now." };
        if (notices.access === "denied") {
            return {
                title: "Notifications are turned off for Wisp",
                detail: "Windows needs your OK before Wisp can show them.",
                action: "Open Windows settings",
                run: () => void openNoticeSettings(),
            };
        }
        if (settings.notifications === "on" && notices.access === "allowed") return null;
        return {
            title: "Show notifications here?",
            detail: "They arrive at the top instead of the bottom right.",
            action: "Show them",
            run: () => void turnOn(),
        };
    });

    /** Opening the centre looks at everything; leaving it marks what came meanwhile. */
    const look = () => {
        void refresh();
        notices.seen();
        return () => notices.seen();
    };

    let centre = $state<HTMLElement>();

    /** The button pressed goes away with its row, so a keyboard press takes focus to what replaced it. */
    async function refocus(event: MouseEvent, selector: string) {
        if (event.detail !== 0) return;
        await tick();
        centre?.querySelector<HTMLButtonElement>(selector)?.focus();
    }

    function clearRows(event: MouseEvent, items: readonly Notice[]) {
        clear(items.map((n) => n.id));
        void refocus(event, ".foot button");
    }

    function undoRows(event: MouseEvent) {
        undo();
        void refocus(event, ".notice button");
    }

    function open(notice: Notice) {
        void notices.open(notice.id);
        onclose();
    }
</script>

<Shelf {layout} page="notifications" wide {onnavigate} {onlook}>
    {#snippet body()}
        <div class="centre" bind:this={centre} {@attach look}>
            {#if offer}
                <div class="quiet">
                    <b>{offer.title}</b>
                    {#if offer.detail}<p>{offer.detail}</p>{/if}
                    {#if offer.action}
                        <Button size="chip" variant="lit" onclick={offer.run}>{offer.action}</Button>
                    {/if}
                </div>
            {:else if !notices.items.length && !cleared}
                <div class="quiet">
                    <b>All quiet</b>
                    <p>New notifications land here after they show at the top.</p>
                </div>
            {:else}
                <div class="apps scroll-thin">
                    {#each groups as { app, items } (app)}
                        <section>
                            <header>
                                <h3 class="micro"><AppIcon icon={items[0].icon} size={16} />{app}</h3>
                                {#if items.length > 1}
                                    <Button
                                        size="chip"
                                        variant="ghost"
                                        aria-label="Clear {app}"
                                        onclick={(e) => clearRows(e, items)}
                                    >
                                        Clear
                                    </Button>
                                {/if}
                            </header>
                            <Group>
                                {#each items as n (n.id)}
                                    <div class="notice row pref-row clickable">
                                        <AppIcon icon={n.icon} size={40} />
                                        <div class="words">
                                            <span class="top">
                                                <span class="title">{n.title}</span>
                                                <span class="time">{ago(n.atMs, clock)}</span>
                                            </span>
                                            <span class="text">{n.body}</span>
                                        </div>
                                        <span class="open">
                                            <Button
                                                size="chip"
                                                aria-label="Open {n.app}: {n.title}, {n.body}"
                                                onclick={() => open(n)}
                                            >
                                                <span class="label">Open{layout === "horizon" ? ` ${n.app}` : ""}</span>
                                            </Button>
                                        </span>
                                        <Button
                                            size={28}
                                            variant="ghost"
                                            class="clear"
                                            aria-label="Clear {n.title}"
                                            onclick={(e) => clearRows(e, [n])}
                                        >
                                            <Icon name="close" size={18} />
                                        </Button>
                                    </div>
                                {/each}
                            </Group>
                        </section>
                    {/each}
                </div>
                <div class="foot" role="status">
                    {#if cleared}
                        <span>{cleared === 1 ? "Notification cleared" : `${cleared} notifications cleared`}</span>
                        <Button size="chip" onclick={undoRows}>Undo</Button>
                    {:else if notices.items.length > 1}
                        <Button size="chip" onclick={(e) => clearRows(e, notices.items)}>Clear all</Button>
                    {/if}
                </div>
            {/if}
        </div>
    {/snippet}
</Shelf>

<style>
    .centre {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        justify-items: center;
        width: 100%;
    }

    .apps {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        width: min(560px, 100%);
        max-height: 336px;
        overflow-y: auto;
        padding-bottom: 24px;
        mask-image: linear-gradient(to top, transparent, black 24px);
    }

    header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-height: 28px;
        padding: 0 12px;
    }

    h3 {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0;
        font-weight: 500;
        line-height: 1.35;
        color: var(--ink-muted);
    }

    .notice {
        position: relative;
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .words {
        display: grid;
        flex: 1;
        min-width: 0;
    }

    .top {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .title,
    .text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .title {
        flex: 1;
        font: 550 var(--t-sm)/1.43 var(--font-display);
    }

    .text {
        font-size: var(--t-sm);
        line-height: 1.43;
        color: var(--ink-soft);
    }

    .time {
        font-size: var(--t-xs);
        font-variant-numeric: tabular-nums;
        color: var(--ink-muted);
        white-space: nowrap;
    }

    /* Out of the layout but still reachable by keyboard until the row is hovered or focused. */
    .open {
        position: absolute;
        right: 48px;
        opacity: 0;
        pointer-events: none;
    }

    .label {
        display: block;
        max-width: 160px;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    /* The whole row is the Open button's hit area, so there is one control and one tab stop. */
    .open :global(.btn)::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: var(--r-row);
    }

    /* A scaled button would become the hit area's box and shrink it mid-press. */
    .open :global(.btn:not(:disabled):active) {
        scale: none;
    }

    .notice :global(.clear) {
        z-index: 1;
        color: var(--ink-muted);
    }

    .notice:is(:hover, :focus-within) {
        background: var(--row-hover);
    }

    .notice:is(:hover, :focus-within) .open {
        position: static;
        opacity: 1;
        pointer-events: auto;
    }

    .notice:is(:hover, :focus-within) .time {
        display: none;
    }

    @media (hover: none) {
        .open {
            position: static;
            opacity: 1;
            pointer-events: auto;
        }

        .time {
            display: none;
        }
    }

    .foot {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        min-height: 28px;
        margin-top: 16px;
        font-size: var(--t-xs);
        color: var(--ink-muted);
    }

    .quiet {
        display: grid;
        justify-items: center;
        gap: 8px;
        padding: 40px 24px 48px;
        text-align: center;
        color: var(--ink-muted);
        font-size: var(--t-sm);
    }

    .quiet b {
        font: 550 var(--t-md)/1.2 var(--font-display);
        color: var(--ink);
    }

    .quiet p {
        margin: 0 0 8px;
    }
</style>

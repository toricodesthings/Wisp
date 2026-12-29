<script lang="ts" module>
    import type { Snippet } from "svelte";
    import type { Notice } from "./notices.ts";
    export type Centre = {
        list: Notice[];
        cleared: number;
        open: (n: Notice) => void;
        dismiss: (n: Notice) => void;
        clear: (app?: string) => void;
        undo: () => void;
    };
    export type GlanceView = { notice: Notice; more: number; near: boolean; open: () => void; act: () => void };
</script>

<script lang="ts">
    // Stand-in island for the notification options: real eyes, Home, shelf and glass around an option's Glance and centre.
    // ?at=glance|near|open|centre  ?with=mail|call|burst|empty|blocked  ?layout=vertical
    import { onMount } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import Wisp from "../../../../apps/desktop/src/lib/mascot/Wisp.svelte";
    import { restLift } from "../../../../apps/desktop/src/lib/mascot/wisp.ts";
    import { NOTCH, RADIUS, WISP_OPEN, openWidth } from "../../../../apps/desktop/src/lib/island/notch.ts";
    import Shelf from "../../../../apps/desktop/src/lib/island/Shelf.svelte";
    import Home from "../../../../apps/desktop/src/lib/pages/Home.svelte";
    import { settings } from "../../../../apps/desktop/src/lib/settings.svelte.ts";
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import type { IconName } from "../../../../apps/desktop/src/lib/ui/icons.ts";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import Tabs from "../../../../apps/desktop/src/lib/ui/Tabs.svelte";
    import AppMark from "./AppMark.svelte";
    import { CALL, EARLIER, MAIL, MESSAGE } from "./notices.ts";

    type Props = {
        glance: Snippet<[GlanceView]>;
        centre: Snippet<[Centre]>;
        /** The centre floats under the bell and the page stays. */
        popover?: boolean;
        width: (near: boolean) => number;
        /** Eyes stay notch-sized, beside the words instead of above them. */
        inline?: boolean;
        /** The centre shows Undo itself while anything is left in it. */
        ownUndo?: boolean;
    };
    let { glance, centre, popover = false, width, inline = false, ownUndo = false }: Props = $props();

    const q = new URLSearchParams(location.search);
    const at = q.get("at");
    const sample = q.get("with");
    settings.layout = q.get("layout") === "vertical" ? "vertical" : "horizon";
    const layout = settings.layout;

    let view = $state<"rest" | "glance" | "home" | "centre">("rest");
    let shown = $state<Notice[]>([]);
    let near = $state(false);
    let list = $state<Notice[]>(sample === "empty" ? [] : EARLIER);
    let taken = $state<Notice[] | null>(null);
    let fresh = $state(false);
    let toast = $state<Notice | null>(null);
    let glanceH = $state(0);
    let openH = $state(0);
    let eyes = $state<ReturnType<typeof Wisp>>();
    let timer = 0;
    let undoTimer = 0;
    let id = 100;

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const isOpen = $derived(view === "home" || view === "centre");
    const notice = $derived(shown.at(-1));
    const closeUp = $derived(near || Boolean(notice?.hold));
    const w = $derived(isOpen ? openWidth(layout, "home") : view === "glance" ? width(closeUp) : NOTCH.width);
    const h = $derived(isOpen ? openH : view === "glance" ? glanceH : NOTCH.height);
    const radius = $derived(isOpen ? RADIUS.open : view === "glance" ? (h > 60 ? RADIUS.glance : RADIUS.notch) : RADIUS.notch);
    const small = $derived(!isOpen && (view === "rest" || inline));
    const scale = $derived(isOpen ? 1 : small ? NOTCH.height / WISP_OPEN : 0.72);
    const y = $derived(isOpen ? 4 : small ? -restLift(NOTCH.height) : 2 - restLift(WISP_OPEN * 0.72) * 0.25);
    const mood = $derived(notice && view === "glance" ? (notice.hold ? "surprised" : "curious") : list.length ? "neutral" : "content");
    const lit = $derived(view === "glance" ? notice : toast);

    function fold() {
        view = "rest";
        near = false;
        shown = [];
    }
    function countdown() {
        clearTimeout(timer);
        if (at || near || notice?.hold) return;
        timer = window.setTimeout(() => (isOpen ? (toast = null) : fold()), 5000);
    }
    function send(...items: Omit<Notice, "id">[]) {
        const added = items.map((n) => ({ ...n, id: ++id }));
        list = [...added.toReversed(), ...list];
        if (view !== "centre") fresh = true;
        if (isOpen) toast = view === "centre" ? null : (added.at(-1) ?? null);
        else {
            shown = [...shown, ...added];
            view = "glance";
        }
        countdown();
        requestAnimationFrame(() => eyes?.look(innerWidth / 2, 160));
        setTimeout(() => eyes?.look(null), 1400);
    }
    function go(next: "home" | "centre") {
        view = next;
        toast = null;
        if (next === "centre") fresh = false;
    }
    function drop(gone: Notice[]) {
        taken = list;
        list = list.filter((n) => !gone.includes(n));
        clearTimeout(undoTimer);
        undoTimer = window.setTimeout(() => (taken = null), 5000);
    }
    const api = $derived<Centre>({
        list,
        cleared: taken ? taken.length - list.length : 0,
        open: (n) => ((list = list.filter((x) => x !== n)), fold()),
        dismiss: (n) => drop([n]),
        clear: (app) => drop(app ? list.filter((n) => n.app === app) : list),
        undo: () => ((list = taken ?? list), (taken = null)),
    });
    const finish = () => {
        list = list.filter((n) => n.id !== notice?.id);
        fold();
    };

    const CORNER = [
        { id: "bell", label: "Notifications", icon: "bell" as IconName },
        { id: "settings", label: "Settings", icon: "cog" as IconName },
    ];
    onMount(() => {
        if (at === "open") return go("home");
        if (at === "centre") return go("centre");
        near = at === "near";
        const wait = setTimeout(() => {
            if (sample === "burst") send(MAIL, MESSAGE, MESSAGE);
            else send(sample === "mail" ? MAIL : sample === "call" ? CALL : MESSAGE);
        }, at ? 0 : 900);
        return () => clearTimeout(wait);
    });
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && (popover && view === "centre" ? go("home") : fold())} />

{#snippet corner()}
    <span class={["bell-set", fresh && "fresh", layout]}>
        <Tabs items={CORNER} active={view === "centre" ? "bell" : undefined} size={layout === "horizon" ? "md" : "sm"}
            onselect={(tab) => tab === "bell" && go(view === "centre" ? "home" : "centre")} />
    </span>
{/snippet}

<main style:width="{Math.max(w, 104)}px">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class={["glass island", isOpen && "open"]}
        style:width="{w}px"
        style:height="{h}px"
        style:border-bottom-left-radius="{radius}px"
        style:border-bottom-right-radius="{radius}px"
        style:--glass-glow={lit ? `color-mix(in oklab, ${lit.hue} 34%, transparent)` : undefined}
        onpointerenter={() => { if (view === "glance") near = true; clearTimeout(timer); }}
        onpointerleave={() => { if (at !== "near") near = false; countdown(); }}
    >
        <button type="button" class="eyes" style:transform="translateY({y}px) scale({scale})"
            aria-label={isOpen ? "Close Wisp" : "Open Wisp"} onclick={() => (isOpen ? fold() : go("home"))}>
            <Wisp bind:this={eyes} emotion={mood} mode={light.current ? "day" : "dark"} tint={settings.tint} class="h-16" />
        </button>

        {#if view === "glance" && notice}
            <div class="glance" style:width="{w}px" bind:offsetHeight={glanceH} role="status">
                {@render glance({ notice, more: shown.length - 1, near: closeUp, open: finish, act: finish })}
            </div>
        {:else if isOpen}
            <div class="page" style:width="{w}px" bind:offsetHeight={openH}>
                {#if view === "home" || popover}
                    <div class="home"><Home onnavigate={() => {}} onopenclock={() => {}} onopenlocation={() => {}} /></div>
                    <div class={["over", layout]}>{@render corner()}</div>
                    {#if view === "centre"}<div class="pop float">{@render body()}</div>{/if}
                    {#if toast}
                        <button type="button" class="arrival float settle" onclick={() => go("centre")}>
                            <AppMark notice={toast} size={40} glyph={24} /><span class="who"><b>{toast.title}</b><span class="muted">{toast.app}</span></span>
                        </button>
                    {/if}
                {:else}
                    <Shelf {layout} page="home" wide onnavigate={() => go("home")} headerRight={corner}>
                        {#snippet body()}{@render inner()}{/snippet}
                    </Shelf>
                {/if}
            </div>
        {/if}
    </div>
</main>

{#snippet body()}{@render inner()}{/snippet}
{#snippet inner()}
    {#if sample === "blocked"}
        <div class="quiet"><b>Notifications are turned off for Wisp</b><p>Windows needs your OK before Wisp can show them.</p>
            <Button size="chip" variant="lit" onclick={() => {}}>Open Windows settings</Button></div>
    {:else if list.length === 0}
        <div class="quiet"><b>All quiet</b><p>New notifications land here after they show at the top.</p></div>
    {:else}
        {@render centre(api)}
    {/if}
    {#if taken && !(ownUndo && list.length)}
            <div class="undo" role="status"><span>{api.cleared === 1 ? "Notification cleared" : `${api.cleared} notifications cleared`}</span>
                <Button size="chip" onclick={api.undo}>Undo</Button></div>
    {/if}
{/snippet}

{#if !q.has("bare")}
    <div class="demo">
        <Button size="chip" onclick={() => send(MESSAGE)}>Message</Button>
        <Button size="chip" onclick={() => send(MAIL)}>Email with buttons</Button>
        <Button size="chip" onclick={() => send(MAIL, MESSAGE, MESSAGE)}>Three at once</Button>
        <Button size="chip" onclick={() => send(CALL)}>Call</Button>
        <Button size="chip" onclick={() => (isOpen ? fold() : go("home"))}>
            <Icon name={isOpen ? "close" : "expand"} size={14} />{isOpen ? "Close Wisp" : "Open Wisp"}
        </Button>
    </div>
{/if}

<style>
    main {
        display: flex;
        flex: none;
        justify-content: center;
        align-items: start;
    }
    /* Same springs as Island.svelte. */
    .island {
        position: relative;
        flex: none;
        overflow: hidden;
        contain: layout style;
        corner-shape: superellipse(1.3);
        transition:
            height 320ms var(--ease-fold),
            width 400ms var(--ease-fold),
            border-radius 320ms var(--ease-fold);
    }
    .island:has(.glance),
    .island.open {
        transition:
            width 480ms var(--ease-unfold),
            height 580ms var(--ease-unfold),
            border-radius 580ms var(--ease-unfold);
    }
    .eyes {
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% 0;
        transform-origin: top center;
        z-index: 3;
        cursor: pointer;
        border-radius: 16px;
        transition: transform 420ms var(--ease-fold);
    }
    .glance,
    .page {
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% 0;
    }
    .home :global(.corner.r > .tabs) {
        visibility: hidden;
    }
    .over {
        position: absolute;
        top: calc(4px + 64px * 0.543);
        right: 16px;
        translate: 0 -50%;
        z-index: 2;
    }
    .over.vertical {
        right: 18px;
    }
    .bell-set.vertical :global(.label) {
        display: none;
    }
    .bell-set.fresh :global([data-page-tab="bell"])::after {
        content: "";
        position: absolute;
        top: 6px;
        left: 20px;
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: var(--accent);
    }
    .pop,
    .arrival {
        position: absolute;
        top: 64px;
        right: 16px;
        z-index: var(--layer-menu);
    }
    .pop {
        width: 344px;
        padding: 4px;
        border-radius: 14px;
        corner-shape: superellipse(1.3);
    }
    .arrival {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 16px 8px 8px;
        border-radius: 16px;
        corner-shape: superellipse(1.3);
        text-align: left;
        cursor: pointer;
    }
    .who {
        display: grid;
        gap: 4px;
        font-size: var(--t-xs);
        line-height: 16px;
    }
    .who b {
        font: 550 var(--t-sm)/20px var(--font-display);
    }
    .muted {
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
    .undo {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        padding: 12px;
        font-size: var(--t-xs);
        color: var(--ink-muted);
    }
    .demo {
        position: fixed;
        right: 16px;
        bottom: 16px;
        display: flex;
        flex-wrap: wrap;
        justify-content: end;
        gap: 8px;
    }
    @media (prefers-reduced-motion: reduce) {
        .island,
        .eyes {
            transition-duration: 1ms !important;
        }
    }
</style>

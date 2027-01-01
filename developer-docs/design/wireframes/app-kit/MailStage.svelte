<script lang="ts">
    // Stand-in island for the Mail options: real eyes, glass, shelf and sibling pages around an option's own page.
    // ?state=live|loading|empty|offline|stale|expired|out|waiting ?tab= ?mail=<id> ?view=write|reply ?find= ?text=large ?rest
    import { onMount, tick, type Component, type Snippet } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import { accentFor } from "../../../../apps/desktop/src/lib/accent.ts";
    import { NOTCH, OPEN_WIDTH, RADIUS, WISP_OPEN, openWidth } from "../../../../apps/desktop/src/lib/island/notch.ts";
    import Shelf, { type Page } from "../../../../apps/desktop/src/lib/island/Shelf.svelte";
    import { accountMood } from "../../../../apps/desktop/src/lib/mascot/mood.ts";
    import Wisp from "../../../../apps/desktop/src/lib/mascot/Wisp.svelte";
    import { restLift } from "../../../../apps/desktop/src/lib/mascot/wisp.ts";
    import { MODULES, type ModuleId } from "../../../../apps/desktop/src/lib/settings.ts";
    import { settings } from "../../../../apps/desktop/src/lib/settings.svelte.ts";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import Pressable from "../../../../apps/desktop/src/lib/ui/primitives/Pressable.svelte";
    import MailSource from "./MailSource.svelte";
    import type { Mail, Source } from "./mail.ts";
    import { MailDesk } from "./mail.svelte.ts";

    type Props = {
        page: Snippet<[MailDesk]>;
        /** As wide as Notes, for two columns. */
        wide?: boolean;
        /** A mail is always open. */
        reads?: boolean;
        /** The row under keyboard focus, in options where rows take actions. */
        focused?: () => Mail | null;
        /** The option's own keys, heard first. */
        onkeys?: (e: KeyboardEvent, desk: MailDesk) => void;
    };
    let { page, wide = false, reads = false, focused, onkeys }: Props = $props();

    const MAIL = "mail" as Page;
    const OTHERS: Partial<Record<string, () => Promise<{ default: unknown }>>> = {
        home: () => import("../../../../apps/desktop/src/lib/pages/Home.svelte"),
        clock: () => import("../../../../apps/desktop/src/lib/pages/Clock.svelte"),
        weather: () => import("../../../../apps/desktop/src/lib/pages/Weather.svelte"),
        music: () => import("../../../../apps/desktop/src/lib/pages/Music.svelte"),
        finance: () => import("../../../../apps/desktop/src/lib/pages/Finance.svelte"),
        system: () => import("../../../../apps/desktop/src/lib/pages/System.svelte"),
        notes: () => import("../../../../apps/desktop/src/lib/pages/Notes.svelte"),
        notifications: () => import("../../../../apps/desktop/src/lib/pages/Notifications.svelte"),
        settings: () => import("../../../../apps/desktop/src/lib/pages/Settings.svelte"),
        profile: () => import("../../../../apps/desktop/src/lib/pages/Profile.svelte"),
    };

    const q = new URLSearchParams(location.search);
    settings.layout = "horizon";
    settings.pageOrder = [...MODULES, "mail" as ModuleId];

    // svelte-ignore state_referenced_locally
    const desk = new MailDesk(reads);
    let open = $state(!q.has("rest"));
    let at = $state<Page>(MAIL);
    let Other = $state.raw<Component<Record<string, unknown>> | null>(null);
    let large = $state(q.get("text") === "large");
    let height = $state(0);
    let eyes = $state<ReturnType<typeof Wisp>>();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const width = $derived(!open ? NOTCH.width : at === MAIL ? (wide ? OPEN_WIDTH.notes : OPEN_WIDTH.horizon) : openWidth("horizon", at));
    const scale = $derived(open ? 1 : NOTCH.height / WISP_OPEN);
    const lift = $derived(open ? 4 : -restLift(NOTCH.height));
    const gate = $derived(desk.source === "out" || desk.source === "waiting" || desk.source === "expired");
    const mood = $derived(
        at !== MAIL || !open
            ? "neutral"
            : desk.source === "loading"
              ? "thinking"
              : (accountMood({
                    state: gate ? "out" : "in",
                    busy: desk.source === "waiting",
                    failed: false,
                    ended: desk.source === "expired",
                    offline: desk.offline,
                }) ?? "neutral"),
    );

    async function go(to: Page) {
        const load = to === at ? undefined : OTHERS[to];
        if (!load) {
            at = MAIL;
            return;
        }
        Other = (await load()).default as Component<Record<string, unknown>>;
        at = to;
    }

    const typing = (t: EventTarget | null) => t instanceof HTMLElement && t.matches("input, textarea, [contenteditable]");

    /** In a field, Esc only leaves the field (and an emptied search or reply with it). */
    function leaveField(field: HTMLElement) {
        field.blur();
        if (desk.replying) desk.replying = false;
        else if (field.matches("[type=search]")) desk.search("");
    }

    function back() {
        if (at !== MAIL) at = MAIL;
        else if (!desk.back()) open = false;
    }

    function keys(e: KeyboardEvent) {
        if (e.defaultPrevented || !open) return;
        if (e.key === "Escape") {
            const field = at === MAIL && !desk.writing && typing(e.target);
            return field ? leaveField(e.target as HTMLElement) : back();
        }
        if (at !== MAIL || gate) return;
        onkeys?.(e, desk);
        if (e.defaultPrevented) return;
        if (typing(e.target)) {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && desk.writing) desk.send();
            return;
        }
        if (e.key === "/") {
            e.preventDefault();
            document.querySelector<HTMLElement>("[data-mail-search], .mail-page input[type=search]")?.focus();
            return;
        }
        if (desk.key(e, focused?.() ?? desk.open)) e.preventDefault();
    }

    const STATES: { id: Source; label: string }[] = [
        { id: "live", label: "Live" },
        { id: "loading", label: "Loading" },
        { id: "empty", label: "Empty" },
        { id: "offline", label: "Offline" },
        { id: "stale", label: "Stale" },
        { id: "expired", label: "Sign-in expired" },
        { id: "out", label: "Not connected" },
    ];

    /** Stands in for Windows text scaling: every step of the app's own ladder grows by a quarter. */
    function enlarge() {
        const root = document.documentElement;
        for (const step of ["micro", "xs", "sm", "md", "lead", "lg", "xl", "2xl", "hero"]) {
            const name = `--t-${step}`;
            root.style.removeProperty(name);
            if (large) root.style.setProperty(name, `${Number.parseFloat(getComputedStyle(root).getPropertyValue(name)) * 1.25}px`);
        }
    }

    function accent() {
        const day = light.current;
        const { accent, ink } = accentFor(settings.tint, day ? "day" : "dark");
        const style = document.documentElement.style;
        style.setProperty("--accent", accent);
        style.setProperty("--accent-ink", ink);
        style.setProperty("--accent-soft", `color-mix(in oklab, ${accent} ${day ? 12 : 16}%, transparent)`);
    }

    async function arrive() {
        desk.arrive();
        await tick();
        eyes?.look(innerWidth / 2, 200);
        setTimeout(() => eyes?.look(null), 1400);
    }

    onMount(() => {
        if (q.has("page")) void go(q.get("page") as Page);
    });
</script>

<svelte:window onkeydown={keys} />

<main {@attach enlarge} {@attach accent}>
    <div
        class={["glass island", open && "open"]}
        style:width="{width}px"
        style:height="{open ? Math.max(NOTCH.height, height) : NOTCH.height}px"
        style:border-bottom-left-radius="{open ? RADIUS.open : RADIUS.notch}px"
        style:border-bottom-right-radius="{open ? RADIUS.open : RADIUS.notch}px"
    >
        <Pressable
            class="mail-eyes"
            style="transform: translateY({lift}px) scale({scale})"
            aria-label={open ? "Close Wisp" : "Open Wisp"}
            onclick={() => (open = !open)}
        >
            <Wisp bind:this={eyes} emotion={mood} mode={light.current ? "day" : "dark"} tint={settings.tint} class="h-16" />
        </Pressable>
        {#if open}
            <div class="page" style:width="{width}px" bind:offsetHeight={height}>
                {#if at === MAIL}
                    <Shelf layout="horizon" page={MAIL} wide onnavigate={go} onlook={(x, y) => eyes?.look(x, y)}>
                        {#snippet body()}
                            <div class="mail-page">
                                {#if gate}<MailSource {desk} />{:else}{@render page(desk)}{/if}
                            </div>
                        {/snippet}
                    </Shelf>
                {:else if Other}
                    <Other
                        onnavigate={go}
                        onlook={(x: number | null, y?: number) => eyes?.look(x, y)}
                        onopenclock={() => go("clock")}
                        onopenlocation={() => go("settings")}
                        onclose={() => (open = false)}
                        ondone={() => (at = MAIL)}
                        oncustomize={() => {}}
                        onpreview={() => {}}
                        onsection={() => {}}
                        ontool={() => {}}
                        onblink={() => eyes?.blink()}
                        section="general"
                        tool="clock"
                    />
                {/if}
            </div>
        {/if}
    </div>
</main>

{#if !q.has("bare")}
    <div class="demo">
        {#each STATES as s (s.id)}
            <Button size="chip" selected={desk.source === s.id} onclick={() => (desk.source = s.id)}>{s.label}</Button>
        {/each}
        <Button size="chip" onclick={arrive}>New mail arrives</Button>
        <Button size="chip" selected={large} onclick={() => (large = !large)}>Larger text</Button>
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

    .island.open {
        transition:
            width 480ms var(--ease-unfold),
            height 580ms var(--ease-unfold),
            border-radius 580ms var(--ease-unfold);
    }

    :global(.pressable.mail-eyes) {
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% 0;
        transform-origin: top center;
        z-index: 3;
        cursor: pointer;
        border-radius: var(--r-row);
        transition: transform 420ms var(--ease-fold);
    }

    .page {
        position: absolute;
        top: 0;
        left: 50%;
        translate: -50% 0;
    }

    .mail-page {
        width: 100%;
    }

    .demo {
        position: fixed;
        right: 16px;
        bottom: 16px;
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
        max-width: 420px;
    }

    @media (prefers-reduced-motion: reduce) {
        .island,
        .island.open,
        :global(.pressable.mail-eyes) {
            transition: var(--still);
        }
    }
</style>

<script lang="ts">
    import { untrack } from "svelte";
    import type { PageProps } from "../island/pageProps.ts";
    import Shelf from "../island/Shelf.svelte";
    import { accountMood, REACTIONS } from "../mascot/mood.ts";
    import { account } from "../modules/account.svelte.ts";
    import { settings } from "../settings.svelte.ts";
    import Group from "../ui/Group.svelte";
    import Icon from "../ui/Icon.svelte";
    import PrefRow from "../ui/PrefRow.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import ProfilePicture from "../ui/ProfilePicture.svelte";

    type Props = Pick<PageProps, "onfeel" | "oncue"> & { ondone: () => void };
    let { ondone, onfeel, oncue }: Props = $props();

    const layout = $derived(settings.layout);

    const view = $derived.by(() => {
        const status = account.status;
        if (status.state === "unavailable") return { kind: "plain", title: "Signing in needs Windows for now." };
        if (status.state === "in") {
            return { kind: "in", title: status.name, detail: status.email, offline: !status.live };
        }
        if (account.busy) return { kind: "waiting", title: "Finish signing in in your browser" };
        if (account.error) return { kind: "out", title: "Sign in with Mistwood", detail: account.error };
        if (status.ended)
            return { kind: "out", title: "You're signed out", detail: "Sign in again to see your profile." };
        return {
            kind: "out",
            title: "Sign in with Mistwood",
            detail: "One account for Wisp, Cadence and more. Wisp works without it.",
        };
    });

    const pageMood = $derived.by(() => {
        const status = account.status;
        return accountMood({
            state: status.state,
            busy: account.busy,
            failed: account.error !== null,
            ended: status.state === "out" && status.ended,
            offline: status.state === "in" && !status.live,
        });
    });
    function syncMood() {
        const next = pageMood;
        untrack(() => onfeel?.(next));
    }
    const releaseMood = () => () => onfeel?.(null);

    /** Celebrates only a sign-in that finishes while the page is watching. */
    let waiting = false;
    function greet() {
        const { busy } = account;
        const signedIn = account.status.state === "in";
        if (busy) waiting = true;
        else if (waiting) {
            waiting = false;
            if (signedIn) untrack(() => oncue?.(REACTIONS.signedIn()));
        }
    }

    /** A button that disappears takes keyboard focus with it; its replacement takes it back. */
    let hadFocus = false;
    function claim(el: HTMLElement) {
        if (hadFocus && !el.contains(document.activeElement)) el.querySelector("button")?.focus();
    }
</script>

<Shelf {layout} page="profile" onnavigate={() => ondone()}>
    {#snippet headerLeft()}
        <span class="title">Profile</span>
    {/snippet}

    {#snippet headerRight()}
        <Button size="sm" onclick={ondone}>
            <Icon name="check" size={14} />
            <span>Done</span>
        </Button>
    {/snippet}

    {#snippet body()}
        <div
            class={["profile fade-in", layout]}
            onfocusin={() => (hadFocus = true)}
            onfocusout={(e) => {
                if (e.relatedTarget) hadFocus = e.currentTarget.contains(e.relatedTarget as Node);
            }}
            {@attach () => account.profileShown()}
            {@attach syncMood}
            {@attach releaseMood}
            {@attach greet}
        >
            <div class="pair">
                <img src="/mistwood-logo.svg" alt="Mistwood" width="72" height="72" />
                <span class={["branch", view.kind === "in" && "joined"]}>
                    <Icon name="link" size={16} />
                </span>
                <span class="picture">
                    <ProfilePicture src={account.picture} size={72} iconSize={32} />
                </span>
            </div>

            <div class="who" role="status">
                <div class="name">{view.title}</div>
                {#if view.detail}
                    <div class="detail">{view.detail}</div>
                {/if}
                {#if view.offline}
                    <div class="detail">Offline. These are your last saved details.</div>
                {/if}
            </div>

            {#if view.kind === "out"}
                <div class="actions" {@attach claim}>
                    <Button size="sm" variant="lit" onclick={() => void account.connect()}>Sign in</Button>
                </div>
            {:else if view.kind === "waiting"}
                <div class="actions" {@attach claim}>
                    <Button size="sm" onclick={account.reopenBrowser}>Open again</Button>
                    <Button size="sm" onclick={() => account.cancel()}>Cancel</Button>
                </div>
            {:else if view.kind === "in"}
                <div class="manage" {@attach claim}>
                    <Group label="Mistwood">
                        <PrefRow title="Mistwood account" subtitle="Change your name, picture, devices and apps">
                            <Button size="chip" onclick={() => account.openMistwood()}>
                                <span>Open Mistwood</span>
                                <Icon name="external" size={14} />
                            </Button>
                        </PrefRow>
                        <PrefRow title="This PC" subtitle="Your account and other devices stay as they are">
                            <Button size="chip" disabled={account.leaving} onclick={() => account.signOut()}>
                                {account.leaving ? "Signing out" : "Sign out"}
                            </Button>
                        </PrefRow>
                    </Group>
                </div>
            {/if}
        </div>
    {/snippet}
</Shelf>

<style>
    .title {
        font: 550 var(--t-lg)/1 var(--font-display);
    }

    .profile {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
        width: 100%;
    }

    .profile.horizon {
        width: 560px;
    }

    .pair {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    /* Dashed until the account is linked, then solid. */
    .branch {
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--accent);
    }

    .branch::before,
    .branch::after {
        content: "";
        width: 24px;
        height: 2px;
        background: repeating-linear-gradient(90deg, currentColor 0 4px, transparent 4px 8px);
        mask-image: linear-gradient(90deg, transparent, black);
    }

    .branch::after {
        scale: -1 1;
    }

    .branch.joined::before,
    .branch.joined::after {
        background: currentColor;
    }

    .picture {
        display: grid;
        place-items: center;
        width: 72px;
        height: 72px;
        border-radius: 50%;
        background: var(--item);
        color: var(--ink-muted);
    }

    .who {
        display: flex;
        flex-direction: column;
        gap: 4px;
        max-width: 100%;
        text-align: center;
        overflow-wrap: anywhere;
    }

    .name {
        font: 550 var(--t-lg)/1.3 var(--font-display);
    }

    .detail {
        font-size: var(--t-xs);
        line-height: 1.45;
        color: var(--ink-muted);
    }

    .actions {
        display: flex;
        gap: 8px;
    }

    .manage {
        align-self: stretch;
    }
</style>

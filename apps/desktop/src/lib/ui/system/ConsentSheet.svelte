<script lang="ts">
    import { sensors } from "../../modules/system.svelte.ts";
    import Icon from "../Icon.svelte";
    import Button from "../primitives/Button.svelte";

    const step = $derived(sensors.sheet);
    const pawnio = $derived(sensors.status.pawnio);

    // Focus goes back to whatever opened the sheet (Allow) when it closes.
    function trap() {
        const before = document.activeElement as HTMLElement | null;
        return () => before?.focus();
    }

    // Each step brings its own buttons; focus lands on the step's main one.
    function focusLast(el: HTMLDivElement) {
        el.querySelector<HTMLButtonElement>("button:last-child")?.focus();
    }

    function onkeydown(e: KeyboardEvent) {
        if (e.key === "Escape") {
            e.stopPropagation();
            sensors.close();
            return;
        }
        if (e.key !== "Tab") return;
        const buttons = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>("button")];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        e.preventDefault();
        buttons[next]?.focus();
    }
</script>

{#if step}
    <div
        class="sheet float"
        role="dialog"
        aria-modal="true"
        aria-label="Show your CPU's temperature"
        tabindex="-1"
        {onkeydown}
        {@attach trap}
    >
        <div class="head">
            <span class="badge"><Icon name="thermo" size={18} /></span>
            <b>Show your CPU's temperature</b>
        </div>
        {#if step === "ask"}
            <ul class="facts">
                <li>
                    <Icon name="chip" size={16} />
                    <span>Reads <b>only your processor's temperature sensors</b>. Nothing else on your PC.</span>
                </li>
                <li>
                    <Icon name="shield" size={16} />
                    {#if pawnio}
                        <span
                            >Installs a small <b>Wisp sensor service</b> that can only read temperatures through
                            <b>PawnIO</b>, already on this PC.</span
                        >
                    {:else}
                        <span
                            >Installs <b>PawnIO</b>, a free, open-source driver signed by Microsoft, and a small
                            <b>Wisp sensor service</b> that can only read temperatures through it.</span
                        >
                    {/if}
                </li>
                <li>
                    <Icon name="approve" size={16} />
                    <span>Windows asks for your approval <b>once</b>.</span>
                </li>
                <li>
                    <Icon name="reset" size={16} />
                    <span>Turn it off or remove it any time in <b>Settings › Privacy</b>.</span>
                </li>
            </ul>
            <div class="act" {@attach focusLast}>
                <Button size="sm" onclick={() => sensors.close()}>Not now</Button>
                <Button variant="lit" size="sm" onclick={() => void sensors.allow()}>Allow</Button>
            </div>
        {:else if step === "waiting"}
            <p class="line">
                <span class="dot" aria-hidden="true"></span>Approve <b>wisp-sensors.exe</b> in the Windows prompt. Wisp keeps
                working while you decide.
            </p>
            <div class="act" {@attach focusLast}><Button size="sm" onclick={() => sensors.close()}>Cancel</Button></div>
        {:else}
            <p class="line" role="status">
                {#if step === "declined"}
                    Nothing was installed, and nothing else changed. Allow stays beside the temperature whenever you
                    want it.
                {:else}
                    Nothing was turned on. {sensors.reason}.
                {/if}
            </p>
            <div class="act" {@attach focusLast}>
                <Button size="sm" onclick={() => sensors.close()}>Close</Button>
                <Button size="sm" onclick={() => void sensors.allow()}>Try again</Button>
            </div>
        {/if}
    </div>
{/if}

<style>
    .sheet {
        position: absolute;
        left: 50%;
        top: 50%;
        translate: -50% -50%;
        z-index: var(--layer-menu);
        width: 452px;
        padding: 20px;
        border-radius: 18px;
        corner-shape: superellipse(1.3);
        transition:
            opacity 160ms ease-out,
            scale 360ms var(--ease-unfold);

        @starting-style {
            opacity: 0;
            scale: 0.96;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .sheet {
            transition-duration: 1ms;
        }
    }

    :global(:root[data-calm="true"]) .sheet {
        transition-duration: 1ms;
    }

    .head {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .badge {
        width: 38px;
        height: 38px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 999px;
        color: var(--accent);
        background: var(--accent-soft);
    }

    .head b {
        font: 550 var(--t-md)/1.15 var(--font-display);
    }

    .facts {
        margin: 16px 0 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .facts li {
        display: grid;
        grid-template-columns: 18px 1fr;
        gap: 8px;
        align-items: start;
        font: 400 var(--t-sm)/1.4 var(--font-sans);
        color: var(--ink-soft);
    }

    .facts li > :global(.icon) {
        margin-top: 1px;
        color: var(--ink-muted);
    }

    .line {
        margin: 16px 0 0;
        font: 400 var(--t-sm)/1.45 var(--font-sans);
        color: var(--ink-soft);
    }

    b {
        color: var(--ink);
        font-weight: 500;
    }

    .dot {
        display: inline-block;
        width: 7px;
        height: 7px;
        margin-right: 8px;
        border-radius: 999px;
        vertical-align: 1px;
        background: var(--accent);
        box-shadow: 0 0 0 4px var(--accent-soft);
    }

    .act {
        margin-top: 16px;
        display: flex;
        justify-content: flex-end;
        gap: 8px;
    }
</style>

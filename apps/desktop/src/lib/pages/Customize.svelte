<script lang="ts">
    import { MediaQuery } from "svelte/reactivity";
    import Shelf from "../island/Shelf.svelte";
    import { FACE, faceStep, faceValue, withFace } from "../mascot/face.ts";
    import { EMOTIONS, RANGES, TINTS, type EmotionName } from "../mascot/rig.ts";
    import TintPicker from "../mascot/TintPicker.svelte";
    import Wisp from "../mascot/Wisp.svelte";
    import { DEFAULTS } from "../settings.ts";
    import { settings } from "../settings.svelte.ts";
    import Group from "../ui/Group.svelte";
    import Icon from "../ui/Icon.svelte";
    import PrefRow from "../ui/PrefRow.svelte";
    import Button from "../ui/primitives/Button.svelte";
    import Slider from "../ui/primitives/Slider.svelte";
    import type { PreviewKind } from "./Settings.svelte";

    type Props = { ondone: () => void; onpreview: (kind: PreviewKind) => void };
    let { ondone, onpreview }: Props = $props();

    const light = new MediaQuery("(prefers-color-scheme: light)");
    const EMOTION_NAMES = Object.keys(EMOTIONS) as EmotionName[];
    const layout = $derived(settings.layout);
    let emotion = $state<EmotionName>("neutral");
    let undo = $state<(() => void) | null>(null);
    let undoTimer = 0;

    function resetMascot() {
        clearTimeout(undoTimer);
        const previous = { tint: settings.tint, matchAccent: settings.matchAccent, face: { ...settings.face } };
        Object.assign(settings, { tint: DEFAULTS.tint, matchAccent: DEFAULTS.matchAccent, face: {} });
        emotion = "neutral";
        undo = () => Object.assign(settings, previous);
        undoTimer = window.setTimeout(() => (undo = null), 5000);
    }

    function performUndo() {
        clearTimeout(undoTimer);
        undo?.();
        undo = null;
    }
</script>

<Shelf {layout} page="settings" onnavigate={() => ondone()}>
    {#snippet headerLeft()}
        <span class="title">Customize</span>
    {/snippet}

    {#snippet headerRight()}
        <Button size="md" onclick={ondone}>Back</Button>
    {/snippet}

    {#snippet body()}
        <div class={["cust", layout]} {@attach () => () => clearTimeout(undoTimer)}>
            <div class="stage">
                <Group label="Preview">
                    <div class="preview">
                        <Wisp
                            {emotion}
                            lod="full"
                            mode={light.current ? "day" : "dark"}
                            tint={settings.tint}
                            base={settings.face}
                            follow={settings.follow}
                            calm={settings.calm === "system" ? undefined : settings.calm === "on"}
                            class="h-20"
                        />
                    </div>
                </Group>
                <Group label="Expressions">
                    <div class="emotions" role="group" aria-label="Preview an expression">
                        {#each EMOTION_NAMES as name (name)}
                            <Button
                                size="chip"
                                selected={emotion === name}
                                aria-pressed={emotion === name}
                                onclick={() => (emotion = name)}
                            >
                                {EMOTIONS[name].label}
                            </Button>
                        {/each}
                    </div>
                </Group>
            </div>

            <div class="prefs">
                <Group label="Eye colour">
                    <PrefRow
                        title="Match accent"
                        subtitle="{TINTS[settings.tint].label} · the island's accent follows the eyes"
                        checked={settings.matchAccent}
                        ontoggle={() => (settings.matchAccent = !settings.matchAccent)}
                    />
                    <TintPicker
                        value={settings.tint}
                        mode={light.current ? "day" : "dark"}
                        onpick={(tint) => {
                            settings.tint = tint;
                            onpreview("tint");
                        }}
                    />
                </Group>

                <div class="faces">
                    {#each FACE as part (part.title)}
                        <Group label={part.title}>
                            {#each part.items as item (item.key)}
                                <PrefRow title={item.label}>
                                    {@const [lo, hi] = RANGES[item.key]}
                                    <div class="slide">
                                        <Slider
                                            label="{part.title} {item.label}"
                                            min={lo}
                                            max={hi}
                                            step={faceStep(item.key)}
                                            value={faceValue(settings.face, item.key)}
                                            onchange={(v) => (settings.face = withFace(settings.face, item.key, v))}
                                        />
                                        <span class="num"
                                            >{Math.round(
                                                ((faceValue(settings.face, item.key) - lo) / (hi - lo)) * 100,
                                            )}%</span
                                        >
                                    </div>
                                </PrefRow>
                            {/each}
                        </Group>
                    {/each}
                </div>

                <Group note="Expressions are drawn on top of this face, so each keeps its own character.">
                    {#if undo}
                        <PrefRow title="Mascot reset">
                            <Button size="chip" variant="lit" onclick={performUndo}>Undo</Button>
                        </PrefRow>
                    {:else}
                        <button type="button" class="row pref-row clickable" onclick={resetMascot}>
                            <div class="t">Reset to default</div>
                            <Icon name="chevron" size={16} />
                        </button>
                    {/if}
                </Group>
            </div>
        </div>
    {/snippet}
</Shelf>

<style>
    .title {
        font: 550 22px/1 var(--font-display);
    }

    .cust {
        display: flex;
        flex-direction: column;
        gap: 16px;
        width: 100%;
        margin-top: 14px;
    }

    .cust.horizon {
        width: 560px;
    }

    .cust.vertical {
        max-height: 340px;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: var(--glass-edge) transparent;
        scrollbar-gutter: stable;
    }

    .stage {
        display: grid;
        gap: 16px;
    }

    .cust.horizon .stage {
        grid-template-columns: 180px 1fr;
    }

    .preview {
        display: grid;
        place-items: center;
        height: 104px;
    }

    .emotions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 6px;
    }

    .prefs {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    .cust.horizon .prefs {
        max-height: 300px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: var(--glass-edge) transparent;
        scrollbar-gutter: stable;
    }

    .faces {
        display: grid;
        gap: 16px;
        align-items: start;
    }

    .cust.horizon .faces {
        grid-template-columns: 1fr 1fr;
    }

    .slide {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 176px;
    }

    .num {
        flex: none;
        width: 34px;
        text-align: right;
        font-size: 12.5px;
        color: var(--ink-muted);
        font-variant-numeric: tabular-nums;
    }
</style>

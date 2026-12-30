<script lang="ts">
    import Group from "../../../../apps/desktop/src/lib/ui/Group.svelte";
    import Icon from "../../../../apps/desktop/src/lib/ui/Icon.svelte";
    import Menu from "../../../../apps/desktop/src/lib/ui/Menu.svelte";
    import OutputPicker from "../../../../apps/desktop/src/lib/ui/OutputPicker.svelte";
    import PrefRow from "../../../../apps/desktop/src/lib/ui/PrefRow.svelte";
    import Tabs from "../../../../apps/desktop/src/lib/ui/Tabs.svelte";
    import WeatherGlyph from "../../../../apps/desktop/src/lib/ui/WeatherGlyph.svelte";
    import { GLYPHS, type GlyphName } from "../../../../apps/desktop/src/lib/ui/glyphs.ts";
    import { ICONS, type IconName } from "../../../../apps/desktop/src/lib/ui/icons.ts";
    import Button from "../../../../apps/desktop/src/lib/ui/primitives/Button.svelte";
    import { Glide } from "../../../../apps/desktop/src/lib/ui/primitives/glide.svelte.ts";
    import { HoverPlate } from "../../../../apps/desktop/src/lib/ui/primitives/hover.svelte.ts";
    import Mark from "../../../../apps/desktop/src/lib/ui/primitives/Mark.svelte";
    import HitArea from "../../../../apps/desktop/src/lib/ui/primitives/HitArea.svelte";
    import Plate from "../../../../apps/desktop/src/lib/ui/primitives/Plate.svelte";
    import Pressable from "../../../../apps/desktop/src/lib/ui/primitives/Pressable.svelte";
    import Search from "../../../../apps/desktop/src/lib/ui/primitives/Search.svelte";
    import Segmented from "../../../../apps/desktop/src/lib/ui/primitives/Segmented.svelte";
    import Skeleton from "../../../../apps/desktop/src/lib/ui/primitives/Skeleton.svelte";
    import Slider from "../../../../apps/desktop/src/lib/ui/primitives/Slider.svelte";
    import TextButton from "../../../../apps/desktop/src/lib/ui/primitives/TextButton.svelte";
    import TextField from "../../../../apps/desktop/src/lib/ui/primitives/TextField.svelte";
    import VolumeSlider from "../../../../apps/desktop/src/lib/ui/primitives/VolumeSlider.svelte";

    const icons = Object.keys(ICONS) as IconName[];
    const glyphs = Object.keys(GLYPHS) as GlyphName[];
    const pages = [
        { id: "home", label: "Home", icon: "home" as IconName },
        { id: "clock", label: "Clock", icon: "clock" as IconName },
    ];

    let picked = $state("home");
    let level = $state(40);
    let query = $state("");
    let on = $state(true);
    let menu = $state(false);
    let output = $state(false);
    const glide = new Glide<string>(
        () => "catalogue",
        () => picked,
    );
    const hover = new HoverPlate();
</script>

<main class="wf-sheet">
    <h2>Button</h2>
    {#each ["control", "lit", "ghost"] as const as variant (variant)}
        <div class="wf-row">
            {#each ["chip", "sm", "md", "lg"] as const as size (size)}
                <Button {variant} {size}>{variant} {size}</Button>
            {/each}
            <Button {variant} selected>selected</Button>
            <Button {variant} disabled>disabled</Button>
        </div>
    {/each}

    <h2>Segmented and Mark</h2>
    <div class="wf-row">
        <Segmented label="Page" items={pages} value={picked} onchange={(id) => (picked = id)} />
        <div class="marked" {@attach glide.attach}>
            <Mark {glide} />
            {#each pages as page (page.id)}
                <button type="button" {@attach glide.track(page.id)} onclick={() => (picked = page.id)}>
                    {page.label}
                </button>
            {/each}
        </div>
    </div>

    <h2>Slider and Skeleton</h2>
    <div class="wf-row">
        <div class="wide"><Slider label="Level" value={level} min={0} max={100} step={1} onchange={(v) => (level = v)} /></div>
        <Skeleton w={160} h={14} />
        <VolumeSlider />
    </div>

    <h2>TextButton and HitArea</h2>
    <div class="wf-row">
        <TextButton onclick={() => (on = !on)}>Allow</TextButton>
        <Pressable onclick={() => (on = !on)}>Unstyled button</Pressable>
        <TextField aria-label="Field" placeholder="Unstyled field" />
        <span class="anchor">Whole surface<HitArea aria-label="Open" onclick={() => (on = !on)} /></span>
    </div>

    <h2>HoverPlate (Plate)</h2>
    <div class="plated" role="list" onpointerleave={hover.leave}>
        <Plate {hover} />
        {#each pages as page (page.id)}
            <div role="listitem" onpointerenter={hover.enter}>{page.label}</div>
        {/each}
    </div>

    <h2>Tabs, Search, Menu, OutputPicker</h2>
    <div class="wf-row">
        <Tabs size="md" items={pages} more={[{ id: "notes", label: "Notes", icon: "more" }]} active={picked} onselect={(id) => (picked = id)} />
        <Search label="Search" bind:value={query} />
        <span class="anchor">
            <Button onclick={() => (menu = !menu)}>Menu</Button>
            {#if menu}<Menu items={pages} current={picked} onpick={(id) => (picked = id)} onclose={() => (menu = false)} />{/if}
        </span>
        <span class="anchor">
            <Button onclick={() => (output = !output)}>Output</Button>
            <OutputPicker open={output} onclose={() => (output = false)} />
        </span>
    </div>

    <h2>Group and PrefRow</h2>
    <Group label="Preferences" note="A settings card">
        <PrefRow title="Toggle" subtitle="With a subtitle" checked={on} ontoggle={() => (on = !on)} />
        <PrefRow title="Action row" onclick={() => (on = !on)} />
    </Group>

    <h2>Icons</h2>
    <div class="wf-icons">
        {#each icons as name (name)}
            <figure><Icon {name} />{name}</figure>
        {/each}
    </div>
    <h2>WeatherGlyph</h2>
    <div class="wf-icons">
        {#each glyphs as name (name)}
            <figure><WeatherGlyph {name} />{name}</figure>
        {/each}
    </div>
</main>

<style>
    main {
        box-sizing: border-box;
        height: 100vh;
        overflow-y: auto;
        color: var(--ink);
        font-family: var(--font-sans);
    }

    .wide {
        width: 220px;
    }

    .anchor,
    .plated,
    .marked {
        position: relative;
    }

    .marked {
        display: flex;
    }

    .marked button {
        position: relative;
        padding: 8px 14px;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
    }

    .plated div {
        position: relative;
        padding: 8px 14px;
    }
</style>

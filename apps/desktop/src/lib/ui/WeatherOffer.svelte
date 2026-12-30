<script lang="ts">
    import { weather } from "../modules/weather.svelte.ts";
    import { settings } from "../settings.svelte.ts";
    import HomeAlcove from "./HomeAlcove.svelte";
    import Icon from "./Icon.svelte";
    import Button from "./primitives/Button.svelte";

    let { side, onchoose }: { side: "l" | "r"; onchoose: () => void } = $props();

    const why = $derived(
        weather.locationDenied
            ? "Location is off"
            : settings.weather === "on"
              ? "Couldn't load yet"
              : "Uses your location",
    );
</script>

<HomeAlcove {side}>
    <div class={["ask", side]}>
        <span class="orb medallion"><Icon name="pin" size={20} /></span>
        <div class="words">
            <div class="title">Weather</div>
            <div class="why">{why}</div>
        </div>
    </div>
    <div class="acts">
        {#if weather.locationDenied}
            <Button variant="lit" size="sm" onclick={onchoose}>Choose a place</Button>
        {:else if settings.weather === "on"}
            <Button variant="lit" size="sm" onclick={() => weather.refresh()}>Try again</Button>
        {:else}
            <Button size="sm" onclick={() => weather.dismissOffer()}>Not now</Button>
            <Button
                variant="lit"
                size="sm"
                aria-label="Show weather"
                aria-describedby="weather-offer-note"
                onclick={() => void weather.enable()}
            >
                Show
            </Button>
            <span id="weather-offer-note" class="sr-only">
                Uses your location to fetch the forecast from Open-Meteo.
            </span>
        {/if}
    </div>
</HomeAlcove>

<style>
    .ask {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .ask.r {
        flex-direction: row-reverse;
    }

    .medallion {
        width: 36px;
        height: 36px;
        flex: none;
    }

    .words {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
    }

    .title {
        font: 500 var(--t-md)/1.1 var(--font-display);
        color: var(--ink);
    }

    .why {
        font: 400 var(--t-xs)/1.2 var(--font-sans);
        color: var(--ink-soft);
    }

    .acts {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        gap: 8px;
    }
</style>

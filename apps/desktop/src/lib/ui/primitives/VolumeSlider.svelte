<script lang="ts">
    import { sound } from "../../modules/sound.svelte.ts";
    import Slider from "./Slider.svelte";

    let { width }: { width?: number } = $props();
</script>

<Slider
    label="Volume"
    min={0}
    max={100}
    step={1}
    value={sound.percent}
    {width}
    onchange={(percent) => sound.setVolume(percent / 100)}
/>

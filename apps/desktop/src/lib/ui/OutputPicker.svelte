<script lang="ts">
    import type { ComponentProps } from "svelte";
    import { sound } from "../modules/sound.svelte.ts";
    import Menu from "./Menu.svelte";

    type Props = { open: boolean; onclose: () => void } & Pick<
        ComponentProps<typeof Menu>,
        "align" | "below" | "header" | "trigger"
    >;
    let { open, onclose, ...rest }: Props = $props();
</script>

{#if open && sound.menuItems.length > 0}
    <Menu
        {...rest}
        items={sound.menuItems}
        current={sound.current}
        readonly={sound.switchFailed}
        note={sound.switchFailed ? "Change it in Windows sound settings" : ""}
        onpick={(id) => void sound.pickOutput(id)}
        {onclose}
    />
{/if}

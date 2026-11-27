<script lang="ts">
    import Button from "./Button.svelte";
    const wash = "#ff0000";
</script>

<!-- ===== header ===== -->
<div role="tablist" class="seg z-50 w-[13px] bg-white/10 transition-all outline-none" title="nope" style:color={wash}>
    <Button><svg></svg></Button>
</div>

<style>
    div {
        color: #123456;
        outline: none;
        z-index: 99;
        font-family: "Comic Sans MS";
        transition: all 200ms ease-in;
    }
</style>

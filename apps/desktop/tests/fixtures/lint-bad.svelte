<script lang="ts">
    import Button from "./Button.svelte";
    const wash = "#ff0000";
</script>

<!-- ===== header ===== -->
<div role="tablist" class="seg z-50 w-[13px] bg-white/10 transition-all outline-none" title="nope" style:color={wash}>
    <Button><svg></svg></Button>
</div>
<div role="group">
    {#each [1, 2] as n (n)}<button type="button" aria-pressed="false">{n}</button>{/each}
</div>
<input type="search" />
<p>Loading tracks…</p>
<span class="ls-kbd">/</span>

<style>
    div {
        color: #123456;
        outline: none;
        z-index: 99;
        border-radius: 14px;
        font-family: "Comic Sans MS";
        transition: all 200ms ease-in;
    }

    div:focus-visible {
        box-shadow: 0 0 0 3px black;
        transition: scale 200ms cubic-bezier(0.2, 0, 0, 1);
    }

    span {
        transition: color 140ms ease;
    }
</style>

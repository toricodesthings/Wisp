<script lang="ts">
    import Icon from "../Icon.svelte";
    import Search from "../primitives/Search.svelte";
    import Button from "../primitives/Button.svelte";

    type Props = {
        query: string;
        searchInput?: HTMLInputElement;
        searchClass?: string;
        ontoggleshelf: () => void;
        onsearch: (q: string) => void;
    };

    let { query, searchInput = $bindable(), searchClass = "", ontoggleshelf, onsearch }: Props = $props();
</script>

<div class="head-row">
    <Button
        variant="control"
        size={36}
        pressed
        aria-label="Hide notes (Ctrl \)"
        aria-expanded="true"
        onclick={ontoggleshelf}
    >
        <Icon name="panel" size={18} />
    </Button>
    <Search
        value={query}
        label="Search notes"
        placeholder="Search notes"
        class={["notes-search", searchClass].filter(Boolean).join(" ")}
        bind:input={searchInput}
        oninput={(e) => onsearch((e.currentTarget as HTMLInputElement).value)}
        onkeydown={(e) => {
            if (e.key === "Escape" && query) {
                e.stopPropagation();
                onsearch("");
            }
        }}
    >
        {#snippet trailing()}
            {#if query}
                <Button variant="ghost" size={22} aria-label="Clear search" onclick={() => onsearch("")}>
                    <Icon name="close" size={13} />
                </Button>
            {:else}
                <kbd class="search-kbd">Ctrl F</kbd>
            {/if}
        {/snippet}
    </Search>
</div>

<style>
    .head-row {
        display: flex;
        align-items: center;
        gap: 8px;
        height: 36px;
        flex: none;
    }

    .head-row :global(.notes-search) {
        height: 36px;
        padding: 0 8px 0 12px;
    }

    .search-kbd {
        font-size: 10.5px;
        padding: 2px 6px;
    }
</style>

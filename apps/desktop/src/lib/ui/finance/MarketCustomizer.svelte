<script lang="ts">
    import { tick } from "svelte";
    import { predictDropSlot, type AssetQuote, type GridRect } from "../../modules/finance.ts";
    import Icon from "../Icon.svelte";
    import AssetBadge from "./AssetBadge.svelte";

    type Props = {
        items: readonly AssetQuote[];
        onreorder: (fromIndex: number, toIndex: number) => void;
        onunpin: (symbol: string) => void;
    };
    let { items, onreorder, onunpin }: Props = $props();

    let stageEl = $state<HTMLDivElement>();
    let scrollEl = $state<HTMLDivElement>();
    let gridEl = $state<HTMLDivElement>();

    let dragIndex = $state<number | null>(null);
    let targetIndex = $state<number | null>(null);
    let dragPos = $state({ x: 0, y: 0, w: 216 });
    let edgeScroll = $state<"top" | "bottom" | null>(null);
    let grabbedIndex = $state<number | null>(null);
    let announcement = $state("");

    let pointerId: number | null = null;
    let origin = { x: 0, y: 0 };
    let grabOffset = { x: 0, y: 0 };
    let lastPtr = { x: 0, y: 0, t: 0 };
    let velocity = { vx: 0, vy: 0 };
    let pendingIndex: number | null = null;
    let rafId = 0;
    let lastClient = { x: 0, y: 0 };

    const draggedItem = $derived(dragIndex !== null ? (items[dragIndex] ?? null) : null);

    const slots = $derived.by(() => {
        if (dragIndex === null || targetIndex === null) {
            return items.map((item) => ({ kind: "item" as const, item }));
        }
        const rest = items.filter((_, i) => i !== dragIndex);
        const out: ({ kind: "item"; item: AssetQuote } | { kind: "ghost"; pos: number })[] = rest.map((item) => ({
            kind: "item",
            item,
        }));
        out.splice(targetIndex, 0, { kind: "ghost", pos: targetIndex + 1 });
        return out;
    });

    function measureSlotRects(): GridRect[] {
        if (!gridEl || !scrollEl) return [];
        const scRect = scrollEl.getBoundingClientRect();
        const children = [...gridEl.children] as HTMLElement[];
        return children.map((el) => {
            const r = el.getBoundingClientRect();
            return {
                x: r.left - scRect.left,
                y: r.top - scRect.top + scrollEl!.scrollTop,
                w: r.width,
                h: r.height,
            };
        });
    }

    async function applyTargetWithFlip(nextIdx: number) {
        if (nextIdx === targetIndex || !gridEl) return;
        const before = new Map<string, DOMRect>();
        for (const el of gridEl.querySelectorAll<HTMLElement>("[data-sym]")) {
            before.set(el.dataset.sym!, el.getBoundingClientRect());
        }
        targetIndex = nextIdx;
        await tick();
        const reduced =
            window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
            document.documentElement.dataset.calm === "true";
        if (reduced) return;
        for (const el of gridEl.querySelectorAll<HTMLElement>("[data-sym]")) {
            const prev = before.get(el.dataset.sym!);
            if (!prev) continue;
            const after = el.getBoundingClientRect();
            const dx = prev.left - after.left;
            const dy = prev.top - after.top;
            if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
            el.animate([{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: "translate3d(0, 0, 0)" }], {
                duration: 220,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            });
        }
    }

    function updateDragPrediction(clientX: number, clientY: number) {
        if (!stageEl || !scrollEl || dragIndex === null || targetIndex === null) return;
        const stRect = stageEl.getBoundingClientRect();
        dragPos = {
            x: clientX - stRect.left - grabOffset.x,
            y: clientY - stRect.top - grabOffset.y,
            w: dragPos.w,
        };
        const scRect = scrollEl.getBoundingClientRect();
        const centerX = clientX - scRect.left - grabOffset.x + dragPos.w / 2;
        const centerY = clientY - scRect.top + scrollEl.scrollTop - grabOffset.y + 22;
        const rects = measureSlotRects();
        const nextIdx = predictDropSlot({ x: centerX, y: centerY }, velocity, rects, targetIndex, 45, 0.2);
        void applyTargetWithFlip(nextIdx);
    }

    function tickAutoScroll() {
        if (dragIndex === null || !scrollEl) {
            edgeScroll = null;
            return;
        }
        const rect = scrollEl.getBoundingClientRect();
        const edge = 24;
        const topDist = lastClient.y - rect.top;
        const botDist = rect.bottom - lastClient.y;
        let delta = 0;
        if (topDist < edge && scrollEl.scrollTop > 0) {
            delta = -Math.max(2, Math.round(((edge - Math.max(0, topDist)) / edge) * 7));
            edgeScroll = "top";
        } else if (botDist < edge && scrollEl.scrollTop + scrollEl.clientHeight < scrollEl.scrollHeight - 1) {
            delta = Math.max(2, Math.round(((edge - Math.max(0, botDist)) / edge) * 7));
            edgeScroll = "bottom";
        } else {
            edgeScroll = null;
        }
        if (delta !== 0) {
            scrollEl.scrollTop += delta;
            updateDragPrediction(lastClient.x, lastClient.y);
        }
        rafId = requestAnimationFrame(tickAutoScroll);
    }

    function onTilePointerDown(e: PointerEvent, index: number) {
        if (e.button !== 0) return;
        if ((e.target as HTMLElement).closest(".edit-x")) return;
        const tile = e.currentTarget as HTMLElement;
        const rect = tile.getBoundingClientRect();
        pointerId = e.pointerId;
        pendingIndex = index;
        origin = { x: e.clientX, y: e.clientY };
        grabOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        lastPtr = { x: e.clientX, y: e.clientY, t: performance.now() };
        lastClient = { x: e.clientX, y: e.clientY };
        velocity = { vx: 0, vy: 0 };
        dragPos = { x: 0, y: 0, w: rect.width };
        tile.setPointerCapture(e.pointerId);
    }

    function onTilePointerMove(e: PointerEvent) {
        if (pointerId !== e.pointerId) return;
        const now = performance.now();
        const dt = Math.max(1, now - lastPtr.t);
        const ivx = (e.clientX - lastPtr.x) / dt;
        const ivy = (e.clientY - lastPtr.y) / dt;
        velocity = {
            vx: velocity.vx * 0.65 + ivx * 0.35,
            vy: velocity.vy * 0.65 + ivy * 0.35,
        };
        lastPtr = { x: e.clientX, y: e.clientY, t: now };
        lastClient = { x: e.clientX, y: e.clientY };

        if (dragIndex === null && pendingIndex !== null) {
            const dist = Math.hypot(e.clientX - origin.x, e.clientY - origin.y);
            if (dist < 5) return;
            dragIndex = pendingIndex;
            targetIndex = pendingIndex;
            cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(tickAutoScroll);
        }
        if (dragIndex !== null) {
            updateDragPrediction(e.clientX, e.clientY);
        }
    }

    function finishDrag(commit: boolean, clientX?: number, clientY?: number) {
        cancelAnimationFrame(rafId);
        edgeScroll = null;
        if (commit && dragIndex !== null && targetIndex !== null && stageEl) {
            const r = stageEl.getBoundingClientRect();
            const inside =
                clientX === undefined ||
                clientY === undefined ||
                (clientX >= r.left - 16 &&
                    clientX <= r.right + 16 &&
                    clientY >= r.top - 16 &&
                    clientY <= r.bottom + 16);
            if (inside && dragIndex !== targetIndex) {
                const sym = items[dragIndex]?.symbol ?? "";
                onreorder(dragIndex, targetIndex);
                announcement = `Moved ${sym} to position ${targetIndex + 1} of ${items.length}`;
            }
        }
        dragIndex = null;
        targetIndex = null;
        pendingIndex = null;
        pointerId = null;
    }

    function onTilePointerUp(e: PointerEvent) {
        if (pointerId !== e.pointerId) return;
        finishDrag(true, e.clientX, e.clientY);
    }

    function onTilePointerCancel(e: PointerEvent) {
        if (pointerId !== e.pointerId) return;
        finishDrag(false);
    }

    function watchEscape() {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && (dragIndex !== null || grabbedIndex !== null)) {
                e.preventDefault();
                e.stopPropagation();
                finishDrag(false);
                grabbedIndex = null;
            }
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }

    function onTileKeyDown(e: KeyboardEvent, index: number) {
        if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            grabbedIndex = grabbedIndex === index ? null : index;
            return;
        }
        if (grabbedIndex !== index) return;
        let next = index;
        if (e.key === "ArrowLeft") next = Math.max(0, index - 1);
        else if (e.key === "ArrowRight") next = Math.min(items.length - 1, index + 1);
        else if (e.key === "ArrowUp") next = Math.max(0, index - 3);
        else if (e.key === "ArrowDown") next = Math.min(items.length - 1, index + 3);
        else return;
        e.preventDefault();
        if (next !== index) {
            const sym = items[index]?.symbol ?? "";
            onreorder(index, next);
            grabbedIndex = next;
            announcement = `Moved ${sym} to position ${next + 1} of ${items.length}`;
            void tick().then(() => {
                gridEl?.querySelector<HTMLElement>(`[data-sym="${sym}"]`)?.focus();
            });
        }
    }
</script>

<div class="cust-top" bind:this={stageEl} {@attach watchEscape}>
    <div class="sr-only" aria-live="polite">{announcement}</div>
    <div class={["edit-scroll-wrap", edgeScroll && `edge-${edgeScroll}`]} bind:this={scrollEl}>
        <div class="edit-grid" bind:this={gridEl}>
            {#each slots as slot (slot.kind === "ghost" ? "__ghost__" : slot.item.symbol)}
                {#if slot.kind === "ghost"}
                    <div class="edit-slot drop-target" aria-hidden="true">Drop · #{slot.pos}</div>
                {:else}
                    {@const realIndex = items.findIndex((x) => x.symbol === slot.item.symbol)}
                    <div
                        class={["carved edit-slot", grabbedIndex === realIndex && "is-grabbed"]}
                        data-sym={slot.item.symbol}
                        role="button"
                        tabindex="0"
                        aria-label="{slot.item.symbol}, {slot.item.name}, position {realIndex + 1} of {items.length}"
                        onpointerdown={(e) => onTilePointerDown(e, realIndex)}
                        onpointermove={onTilePointerMove}
                        onpointerup={onTilePointerUp}
                        onpointercancel={onTilePointerCancel}
                        onkeydown={(e) => onTileKeyDown(e, realIndex)}
                    >
                        <AssetBadge symbol={slot.item.symbol} market={slot.item.market} size={22} />
                        <div class="es-id">
                            <div class="es-sym">{slot.item.symbol}</div>
                            <div class="es-sub">{slot.item.name}</div>
                        </div>
                        <button
                            type="button"
                            class="edit-x"
                            aria-label="Unpin {slot.item.symbol}"
                            onclick={(e) => {
                                e.stopPropagation();
                                onunpin(slot.item.symbol);
                            }}
                        >
                            <Icon name="pinOff" size={14} />
                        </button>
                    </div>
                {/if}
            {/each}
        </div>
    </div>

    {#if draggedItem}
        <div
            class="edit-slot is-dragging"
            style:width="{dragPos.w}px"
            style:transform="translate3d({dragPos.x}px, {dragPos.y}px, 0) rotate(-1.4deg) scale(1.03)"
            aria-hidden="true"
        >
            <AssetBadge symbol={draggedItem.symbol} market={draggedItem.market} size={22} />
            <div class="es-id">
                <div class="es-sym">{draggedItem.symbol}</div>
                <div class="es-sub">{draggedItem.name}</div>
            </div>
            <span class="drag-grip"><Icon name="grip" size={14} /></span>
        </div>
    {/if}
</div>

<style>
    .cust-top {
        position: relative;
        height: 148px;
        display: flex;
        flex-direction: column;
    }

    .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
    }

    .edit-scroll-wrap {
        position: relative;
        height: 148px;
        overflow-y: auto;
        scrollbar-width: none;
    }

    .edit-scroll-wrap::-webkit-scrollbar {
        display: none;
    }

    .edit-scroll-wrap.edge-top::before,
    .edit-scroll-wrap.edge-bottom::after {
        content: "";
        position: sticky;
        display: block;
        left: 0;
        right: 0;
        height: 18px;
        pointer-events: none;
        z-index: 2;
    }

    .edit-scroll-wrap.edge-top::before {
        top: 0;
        margin-bottom: -18px;
        background: linear-gradient(to bottom, color-mix(in oklab, var(--accent) 14%, transparent), transparent);
    }

    .edit-scroll-wrap.edge-bottom::after {
        bottom: 0;
        margin-top: -18px;
        background: linear-gradient(to top, color-mix(in oklab, var(--accent) 14%, transparent), transparent);
    }

    .edit-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        padding: 2px 2px 8px;
    }

    .edit-slot {
        position: relative;
        display: flex;
        align-items: center;
        gap: 7px;
        height: 44px;
        padding: 0 7px 0 9px;
        border-radius: 14px;
        cursor: grab;
        touch-action: none;
    }

    .edit-slot.is-grabbed {
        background: color-mix(in oklab, var(--accent) 12%, var(--fin-card-hi));
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, var(--accent) 36%, var(--fin-card-rim)),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 44%, transparent);
    }

    .edit-slot.drop-target {
        justify-content: center;
        cursor: default;
        background: color-mix(in oklab, var(--accent) 9%, transparent);
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--accent) 28%, transparent);
        border: 1.5px dashed color-mix(in oklab, var(--accent) 72%, transparent);
        color: var(--accent);
        font: 520 11.5px/1 var(--font-display);
    }

    .edit-slot.is-dragging {
        position: absolute;
        top: 0;
        left: 0;
        z-index: 6;
        pointer-events: none;
        cursor: grabbing;
        background: color-mix(in oklab, var(--accent) 16%, var(--glass-fallback));
        box-shadow:
            inset 0 1px 0 color-mix(in oklab, var(--accent) 52%, white),
            inset 0 0 0 1px color-mix(in oklab, var(--accent) 55%, transparent),
            0 16px 32px rgb(0 0 0 / 0.52),
            0 3px 8px rgb(0 0 0 / 0.28);
    }

    @media (prefers-color-scheme: light) {
        .edit-slot.is-dragging {
            background: color-mix(in oklab, var(--accent) 11%, var(--glass-fallback));
            box-shadow:
                inset 0 1px 0 white,
                inset 0 0 0 1px color-mix(in oklab, var(--accent) 46%, transparent),
                0 14px 28px rgb(0 0 0 / 0.14);
        }
    }

    .es-id {
        min-width: 0;
        flex: 1;
    }

    .es-sym {
        font: 550 12.5px/1 var(--font-display);
        color: var(--ink);
    }

    .es-sub {
        font: 400 11.5px/1.1 var(--font-sans);
        color: var(--ink-muted);
        margin-top: 2px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .edit-x {
        width: 28px;
        height: 28px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        background: color-mix(in oklab, var(--ink) 6%, transparent);
        color: var(--ink-muted);
        flex: none;
        cursor: pointer;
    }

    @media (hover: hover) {
        .edit-x:hover {
            color: var(--ink);
            background: var(--row-hover);
        }
    }

    .drag-grip {
        color: var(--accent);
        opacity: 0.85;
        display: grid;
        place-items: center;
        padding-right: 4px;
    }
</style>

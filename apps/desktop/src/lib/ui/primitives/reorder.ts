import { flip } from "../motion.ts";

export type ReorderRect = { x: number; y: number; w: number; h: number };

export function nearestSlot(point: { x: number; y: number }, rects: readonly ReorderRect[], current: number): number {
    if (!rects.length) return current;
    return rects.reduce(
        (best, r, i) => {
            const dist = Math.hypot(point.x - (r.x + r.w / 2), point.y - (r.y + r.h / 2));
            return dist < best.dist ? { index: i, dist } : best;
        },
        { index: current, dist: Infinity },
    ).index;
}

function slotRects(cards: HTMLElement[], dragged: HTMLElement, dx: number, dy: number): ReorderRect[] {
    return cards.map((card) => {
        const r = card.getBoundingClientRect();
        const lifted = card === dragged;
        return { x: r.left - (lifted ? dx : 0), y: r.top - (lifted ? dy : 0), w: r.width, h: r.height };
    });
}

/** The card follows the pointer; on release every `[attr]` card slides to its new place. Escape puts it back. */
export function startReorderDrag(opts: {
    event: PointerEvent;
    container: HTMLElement | undefined;
    attr: string;
    startIndex: number;
    threshold?: number;
    onDrag: (slot: number) => void;
    onDrop: (from: number, to: number) => void;
    onEnd: () => void;
}): void {
    const { event, container, attr, startIndex, onDrag, onDrop, onEnd } = opts;
    const threshold = opts.threshold ?? 6;
    if (event.button !== 0 || startIndex === -1 || !container) return;
    if ((event.target as HTMLElement).closest("button")) return;

    const card = event.currentTarget as HTMLElement;
    const startX = event.clientX;
    const startY = event.clientY;
    const startScroll = container.scrollTop;
    let active = false;
    let lastSlot = startIndex;

    const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY + container.scrollTop - startScroll;
        if (!active && Math.hypot(dx, dy) < threshold) return;
        const cards = [...container.querySelectorAll<HTMLElement>(`[${attr}]`)];
        const [oldX = 0, oldY = 0] = active ? card.style.translate.split(" ").map(Number.parseFloat) : [];
        active = true;
        lastSlot = nearestSlot({ x: ev.clientX, y: ev.clientY }, slotRects(cards, card, oldX, oldY), lastSlot);
        card.style.translate = `${dx}px ${dy}px`;
        onDrag(lastSlot);
    };

    const end = (commit: boolean) => {
        removeEventListener("pointermove", onMove);
        removeEventListener("pointerup", onUp);
        removeEventListener("pointercancel", onCancel);
        removeEventListener("keydown", onKey, true);
        if (!active) return onEnd();
        addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => removeEventListener("click", swallow, true));
        const settle = () => {
            card.style.translate = "";
            if (commit && lastSlot !== startIndex) onDrop(startIndex, lastSlot);
            onEnd();
        };
        void flip(container, attr, settle, { id: card.getAttribute(attr) ?? "", rect: card.getBoundingClientRect() });
    };

    const swallow = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
    };
    const onUp = () => end(true);
    const onCancel = () => end(false);
    const onKey = (ev: KeyboardEvent) => {
        if (!active || ev.key !== "Escape") return;
        swallow(ev);
        end(false);
    };

    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    addEventListener("keydown", onKey, true);
}

export function gridArrowDelta(key: string, cols: number): number {
    if (key === "ArrowUp") return -cols;
    if (key === "ArrowDown") return cols;
    if (cols > 1 && key === "ArrowLeft") return -1;
    if (cols > 1 && key === "ArrowRight") return 1;
    return 0;
}

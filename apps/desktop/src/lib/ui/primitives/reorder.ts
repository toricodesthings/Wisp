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

export function measureChildren(container: HTMLElement): ReorderRect[] {
    return [...container.children].map((child) => {
        const r = child.getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
}

export function startReorderDrag(opts: {
    event: PointerEvent;
    container: HTMLElement | undefined;
    startIndex: number;
    threshold?: number;
    onDrag: (slot: number) => void;
    onDrop: (from: number, to: number) => void;
    onEnd: () => void;
}): void {
    const { event, container, startIndex, onDrag, onDrop, onEnd } = opts;
    const threshold = opts.threshold ?? 6;
    if (event.button !== 0 || startIndex === -1 || !container) return;
    if ((event.target as HTMLElement).closest("button")) return;

    const startX = event.clientX;
    const startY = event.clientY;
    let active = false;
    let lastSlot = startIndex;

    const onMove = (ev: PointerEvent) => {
        if (!active && Math.hypot(ev.clientX - startX, ev.clientY - startY) < threshold) return;
        active = true;
        lastSlot = nearestSlot({ x: ev.clientX, y: ev.clientY }, measureChildren(container), lastSlot);
        onDrag(lastSlot);
    };

    const onUp = () => {
        removeEventListener("pointermove", onMove);
        removeEventListener("pointerup", onUp);
        removeEventListener("pointercancel", onUp);
        if (active && lastSlot !== startIndex) onDrop(startIndex, lastSlot);
        onEnd();
    };

    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
}

export function gridArrowDelta(key: string, cols: number): number {
    if (key === "ArrowUp") return -cols;
    if (key === "ArrowDown") return cols;
    if (cols > 1 && key === "ArrowLeft") return -1;
    if (cols > 1 && key === "ArrowRight") return 1;
    return 0;
}

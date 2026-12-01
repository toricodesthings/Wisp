type Side = "above" | "below";
type Align = "start" | "center" | "end";

type FitInput = {
    trigger: DOMRect;
    clip: DOMRect;
    natural: { width: number; height: number };
    prefer: Side;
    align: Align;
    gap: number;
    inset: number;
};

export function fitMenu(i: FitInput): { side: Side; maxHeight: number; shift: number } {
    const room = {
        above: i.trigger.top - i.clip.top - i.gap - i.inset,
        below: i.clip.bottom - i.trigger.bottom - i.gap - i.inset,
    };
    const other: Side = i.prefer === "above" ? "below" : "above";
    const side = i.natural.height <= room[i.prefer] || room[i.prefer] >= room[other] ? i.prefer : other;
    const maxHeight = Math.max(0, Math.min(i.natural.height, room[side]));

    const left =
        i.align === "start"
            ? i.trigger.left
            : i.align === "end"
              ? i.trigger.right - i.natural.width
              : i.trigger.left + (i.trigger.width - i.natural.width) / 2;
    const right = left + i.natural.width;
    const low = i.clip.left + i.inset;
    const high = i.clip.right - i.inset;
    const shift = left < low ? low - left : right > high ? Math.max(high - right, low - left) : 0;
    return { side, maxHeight, shift };
}

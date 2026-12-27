/** The value when it is a finite number, else undefined. */
export const finite = (value: unknown): number | undefined =>
    typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** The value when it is a finite number above zero, else undefined. */
export const positive = (value: unknown): number | undefined => {
    const n = finite(value);
    return n !== undefined && n > 0 ? n : undefined;
};

/** An undo record that has not expired yet. */
export const freshUndo = <T extends { expiresAt: number }>(undo: T | undefined, now: number): T | undefined =>
    undo && now <= undo.expiresAt ? undo : undefined;

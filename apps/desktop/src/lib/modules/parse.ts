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

export const flag = (value: unknown, fallback: boolean): boolean => (typeof value === "boolean" ? value : fallback);

export const text = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : fallback);

export const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.find((a) => a === value) ?? fallback;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
    Boolean(value) && typeof value === "object";

/** Stored JSON as an object, or null when it is missing, broken or not an object. */
export function jsonRecord(raw: string | null): Record<string, unknown> | null {
    if (!raw) return null;
    try {
        const data: unknown = JSON.parse(raw);
        return isRecord(data) ? data : null;
    } catch {
        return null;
    }
}

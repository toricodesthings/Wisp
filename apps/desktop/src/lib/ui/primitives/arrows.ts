export function arrowStep<T>(e: KeyboardEvent, ids: readonly T[], current: T): T | null {
    const step =
        e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return null;
    e.preventDefault();
    return ids[(ids.indexOf(current) + step + ids.length) % ids.length];
}

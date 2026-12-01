export function move<T>(list: readonly T[], from: number, to: number): T[] {
    if (from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return [...list];
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
}

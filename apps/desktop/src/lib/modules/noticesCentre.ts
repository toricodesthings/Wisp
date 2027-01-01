// Only the lazy centre page uses these, so they stay out of the first chunk.
import type { Notice } from "./notices.ts";

export function byApp(list: readonly Notice[]): { app: string; items: Notice[] }[] {
    const groups = new Map<string, Notice[]>();
    for (const n of list) groups.set(n.app, [...(groups.get(n.app) ?? []), n]);
    return [...groups].map(([app, items]) => ({ app, items }));
}

export function ago(atMs: number, now: number): string {
    const minutes = Math.floor((now - atMs) / 60_000);
    if (minutes < 1) return "now";
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    return hours < 24 ? `${hours} hr` : `${Math.floor(hours / 24)} d`;
}

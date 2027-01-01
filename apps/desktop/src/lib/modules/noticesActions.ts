// What only the lazy pages do, kept out of the first chunk.
import * as platform from "../platform/notices.ts";
import { settings } from "../settings.svelte.ts";
import { notices } from "./notices.svelte.ts";

const UNDO_MS = 5000;
let undoTimer = 0;

export async function turnOn() {
    notices.access = await platform.requestNoticeAccess();
    if (notices.access === "allowed") settings.notifications = "on";
}

export async function refresh() {
    notices.access = await platform.noticeAccess();
    if (settings.notifications === "on") await platform.resendNotices();
}

async function commit() {
    const ids = notices.pending;
    await platform.removeNotices(ids);
    notices.pending = notices.pending.filter((id) => !ids.includes(id));
}

export function clear(ids: number[]) {
    notices.pending = [...notices.pending, ...ids];
    clearTimeout(undoTimer);
    undoTimer = window.setTimeout(() => void commit(), UNDO_MS);
}

export function undo() {
    clearTimeout(undoTimer);
    notices.pending = [];
}

import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createLogger } from "../log.ts";
import type { Access, Banner, Notice } from "../modules/notices.ts";

const log = createLogger("platform:notices");

type Args = Record<string, unknown>;

async function call<T>(cmd: string, args?: Args): Promise<T | undefined> {
    if (__WISP_PREVIEW__ && !isTauri()) {
        return (await import("../modules/noticesFixtures.ts")).call(cmd) as T;
    }
    if (!isTauri()) return undefined;
    return invoke<T>(cmd, args);
}

/** Logs a failed command by name only, so no notification text reaches the log. */
async function attempt(cmd: string, args?: Args): Promise<boolean> {
    try {
        await call(cmd, args);
        return true;
    } catch (err) {
        log.warn(`IPC ${cmd} failed`, { kind: "ipc", cmd }, err);
        return false;
    }
}

async function ask(cmd: string): Promise<Access> {
    try {
        return (await call<Access>(cmd)) ?? "unsupported";
    } catch (err) {
        log.error(`IPC ${cmd} failed`, err, { kind: "ipc", cmd });
        return "unsupported";
    }
}

export const noticeAccess = () => ask("notices_access");
export const requestNoticeAccess = () => ask("notices_request");
export const releaseNotice = () => attempt("notices_release");
export const openNoticeSettings = () => attempt("notices_settings");
export const pressNotice = (id: number, button: number) => attempt("notices_press", { id, button });
export const replyNotice = (id: number, text: string) => attempt("notices_reply", { id, text });
export const holdNotice = (id: number) => attempt("notices_hold", { id });
export const closeNotice = (id: number) => attempt("notices_close", { id });
export const openNotice = (id: number) => attempt("notices_open", { id });
export const removeNotices = (ids: number[]) => attempt("notices_remove", { ids });
export const testNotice = () => attempt("notices_test");
export const resendNotices = () => attempt("notices_watch", { on: true });

export function watchNotices(onList: (list: Notice[]) => void, onBanner: (banner: Banner | null) => void) {
    let stopped = false;
    if (__WISP_PREVIEW__ && !isTauri()) {
        let off: (() => void) | undefined;
        void import("../modules/noticesFixtures.ts").then((m) => {
            if (!stopped) off = m.watch(onList, onBanner);
        });
        return () => {
            stopped = true;
            off?.();
        };
    }
    if (!isTauri()) return () => {};
    const offs = Promise.all([
        listen<Notice[]>("notices", (e) => onList(e.payload)),
        listen<Banner | null>("banner", (e) => onBanner(e.payload)),
    ]);
    // Watching starts only once both listeners are in place, or the first list would be missed.
    void offs.then(() => stopped || resendNotices());
    return () => {
        stopped = true;
        void attempt("notices_watch", { on: false });
        void offs.then((all) => all.forEach((off) => off()));
    };
}

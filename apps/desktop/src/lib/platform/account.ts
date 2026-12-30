import { invoke, isTauri } from "@tauri-apps/api/core";

export type AccountStatus =
    | { state: "unavailable" }
    | { state: "out"; ended: boolean }
    | { state: "in"; live: boolean; name: string; email: string; picture: string };

const OUT: AccountStatus = { state: "out", ended: false };

/** The browser preview has no Rust side, so it keeps a sample account to draw every state. */
const preview = __WISP_PREVIEW__ && !isTauri();
let sample: AccountStatus = OUT;
const SAMPLE: AccountStatus = {
    state: "in",
    live: true,
    name: "Tori",
    email: "name@example.com",
    picture:
        "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72'><rect width='72' height='72' fill='%237d93c4'/></svg>",
};

const call = <T>(cmd: string, fallback: () => T, args?: Record<string, unknown>): Promise<T> =>
    preview ? Promise.resolve(fallback()) : isTauri() ? invoke<T>(cmd, args) : Promise.resolve(fallback());

export const status = () => call("account_status", () => sample);
export const refresh = (force: boolean) => call("account_refresh", () => sample, { force });
export const connect = () => call("account_connect", () => (sample = SAMPLE));
export const signOut = () => call("account_sign_out", () => (sample = OUT));
export const reopenBrowser = () => call<void>("account_reopen_browser", () => undefined);
export const cancelConnect = () => call<void>("account_cancel_connect", () => undefined);
export const openAccount = () => call<void>("account_open", () => undefined);

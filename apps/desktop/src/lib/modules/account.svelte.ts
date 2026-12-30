import { createLogger } from "../log.ts";
import * as api from "../platform/account.ts";
import type { AccountStatus } from "../platform/account.ts";
import { dueForRefresh, signInFailure } from "./account.ts";

const log = createLogger("account");

let status = $state.raw<AccountStatus>({ state: "out", ended: false });
let busy = $state(false);
let error = $state<string | null>(null);
let leaving = $state(false);
let checkedAt = 0;
let visited = false;
let checking = false;
/** Bumped by sign-out and cancel, so answers that arrive late are dropped. */
let generation = 0;

const failed = (cmd: string) => (err: unknown) => log.error("Account request failed", err, { kind: "ipc", cmd });

async function apply(cmd: string, request: Promise<AccountStatus>) {
    const at = generation;
    try {
        const next = await request;
        if (at === generation) status = next;
    } catch (err) {
        failed(cmd)(err);
    }
}

const loaded = apply("account_status", api.status());

async function check(onProfile: boolean) {
    await loaded;
    if (checking || status.state !== "in") return;
    if (!dueForRefresh({ now: Date.now(), checkedAt, onProfile, visited })) return;
    const force = visited;
    visited = false;
    checking = true;
    checkedAt = Date.now();
    await apply("account_refresh", api.refresh(force));
    checking = false;
}

export const account = {
    get status() {
        return status;
    },
    get busy() {
        return busy;
    },
    get leaving() {
        return leaving;
    },
    get error() {
        return error;
    },
    /** The picture to show on the profile button, if signed in. */
    get picture() {
        return status.state === "in" ? status.picture : "";
    },
    opened: () => void check(false),
    profileShown: () => void check(true),
    async connect() {
        const at = ++generation;
        busy = true;
        error = null;
        try {
            const next = await api.connect();
            if (at !== generation) return;
            status = next;
            checkedAt = Date.now();
        } catch (err) {
            if (at !== generation) return;
            error = signInFailure(err);
            if (error) failed("account_connect")(err);
        }
        busy = false;
    },
    cancel() {
        generation++;
        busy = false;
        // Rust may already have been past its cancel check, so ask what it kept.
        void api
            .cancelConnect()
            .catch(failed("account_cancel_connect"))
            .then(() => apply("account_status", api.status()));
    },
    reopenBrowser: () => void api.reopenBrowser().catch(failed("account_reopen_browser")),
    signOut() {
        generation++;
        busy = false;
        error = null;
        // Sign-out waits for a refresh in flight, which can take a while on a hanging network.
        leaving = true;
        void apply("account_sign_out", api.signOut()).then(() => (leaving = false));
    },
    openMistwood() {
        visited = true;
        void api.openAccount().catch(failed("account_open"));
    },
};

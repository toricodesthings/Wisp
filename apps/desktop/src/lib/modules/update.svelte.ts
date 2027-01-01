import { applyUpdate, checkUpdate, downloadUpdate, updatable } from "../platform/update.ts";
import { createLogger } from "../log.ts";
import { settings } from "../settings.svelte.ts";
import { SETTINGS_KEY } from "../settings.ts";
import { justUpdated, updater, type UpdateState } from "./update.ts";

const state = $state<UpdateState>({ phase: "idle", version: null });
let open = false;
let progress = $state(0);

const RESTART_NOTICE_MS = 1600;
const VERSION_KEY = "wisp.version";

// Read as the module loads, before the settings effect first writes its key.
function readUpdated(): boolean {
    try {
        const last = localStorage.getItem(VERSION_KEY);
        const returning = localStorage.getItem(SETTINGS_KEY) !== null;
        localStorage.setItem(VERSION_KEY, __WISP_VERSION__);
        return justUpdated(last, __WISP_VERSION__, returning);
    } catch (err) {
        createLogger("update").warn("could not record the version", {}, err);
        return false;
    }
}

let updated = updatable() && readUpdated();

const actions = updater(state, {
    check: checkUpdate,
    download: () => {
        progress = 0;
        return downloadUpdate((fraction) => (progress = fraction));
    },
    settle: () => {
        progress = 1;
        return new Promise((done) => setTimeout(done, RESTART_NOTICE_MS));
    },
    apply: applyUpdate,
    auto: () => settings.autoUpdate,
    busy: () => open,
});

export const updates = {
    get phase() {
        return state.phase;
    },
    get version() {
        return state.version;
    },
    /** How much of the download has arrived, 0 to 1. */
    get progress() {
        return progress;
    },
    /** True once, on the first run after an update. */
    takeUpdated() {
        const was = updated;
        updated = false;
        return was;
    },
    check: () => void actions.check(),
    install: () => void actions.install(),
    setOpen(next: boolean) {
        open = next;
        void (next ? actions.check() : actions.autoInstall());
    },
};

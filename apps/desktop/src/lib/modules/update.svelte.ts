import { applyUpdate, checkUpdate, downloadUpdate } from "../platform/update.ts";
import { settings } from "../settings.svelte.ts";
import { updater, type UpdateState } from "./update.ts";

const state = $state<UpdateState>({ phase: "idle", version: null });
let open = false;

const actions = updater(state, {
    check: checkUpdate,
    download: downloadUpdate,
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
    check: () => void actions.check(),
    install: () => void actions.install(),
    /** The island reports opening and closing: each open checks, each close lets an automatic update in. */
    setOpen(next: boolean) {
        open = next;
        void (next ? actions.check() : actions.autoInstall());
    },
};

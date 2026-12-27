export type UpdatePhase = "idle" | "checking" | "current" | "available" | "installing" | "ready" | "failed";
export type UpdateState = { phase: UpdatePhase; version: string | null };

export type UpdateIo = {
    check(): Promise<string | null>;
    download(): Promise<void>;
    apply(): Promise<void>;
    auto(): boolean;
    /** An install restarts Wisp, so an automatic one waits while the island is in use. */
    busy(): boolean;
};

export function updater(state: UpdateState, io: UpdateIo) {
    let checking = false;

    async function run(unattended: boolean) {
        if (state.phase !== "available" && state.phase !== "ready") return;
        const downloaded = state.phase === "ready";
        state.phase = "installing";
        try {
            if (!downloaded) await io.download();
            // The island may have opened during the download.
            if (unattended && io.busy()) state.phase = "ready";
            else await io.apply();
        } catch {
            state.phase = "failed";
        }
    }

    async function autoInstall() {
        if (io.auto() && !io.busy()) await run(true);
    }

    async function look() {
        // A found update stays on screen while it is checked again.
        const found = state.phase === "available";
        if (!found) state.phase = "checking";
        try {
            const version = await io.check();
            if (state.phase !== "checking" && state.phase !== "available") return;
            state.version = version;
            state.phase = version ? "available" : "current";
        } catch {
            if (!found) state.phase = "failed";
        }
    }

    async function check() {
        if (checking || state.phase === "installing" || state.phase === "ready") return;
        checking = true;
        await look();
        checking = false;
        await autoInstall();
    }

    return { check, install: () => run(false), autoInstall };
}

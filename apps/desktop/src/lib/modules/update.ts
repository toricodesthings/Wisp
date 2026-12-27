export type UpdatePhase = "idle" | "checking" | "current" | "available" | "installing" | "failed";
export type UpdateState = { phase: UpdatePhase; version: string | null };

export type UpdateIo = {
    check(): Promise<string | null>;
    install(): Promise<void>;
    auto(): boolean;
    /** An install restarts Wisp, so an automatic one waits while the island is in use. */
    busy(): boolean;
};

export function updater(state: UpdateState, io: UpdateIo) {
    async function install() {
        if (state.phase !== "available") return;
        state.phase = "installing";
        try {
            await io.install();
        } catch {
            state.phase = "failed";
        }
    }

    async function autoInstall() {
        if (io.auto() && !io.busy()) await install();
    }

    async function check() {
        if (state.phase === "checking" || state.phase === "installing") return;
        state.phase = "checking";
        try {
            state.version = await io.check();
        } catch {
            state.phase = "failed";
            return;
        }
        state.phase = state.version ? "available" : "current";
        await autoInstall();
    }

    return { check, install, autoInstall };
}

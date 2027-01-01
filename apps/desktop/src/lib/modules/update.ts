export type UpdatePhase =
    | "idle"
    | "checking"
    | "current"
    | "available"
    | "installing"
    | "restarting"
    | "ready"
    | "failed";
export type UpdateState = { phase: UpdatePhase; version: string | null };

export type UpdateIo = {
    check(): Promise<string | null>;
    download(): Promise<void>;
    /** Holds the restart long enough to say it is coming. */
    settle(): Promise<void>;
    apply(): Promise<void>;
    auto(): boolean;
    /** An install restarts Wisp, so an automatic one waits while the island is in use. */
    busy(): boolean;
};

/** Whether this run is the first on a new version. `returning` covers releases that recorded none. */
export const justUpdated = (last: string | null, current: string, returning: boolean): boolean =>
    last === null ? returning : last !== current;

export function updater(state: UpdateState, io: UpdateIo) {
    let checking = false;

    async function run(unattended: boolean) {
        if (state.phase !== "available" && state.phase !== "ready") return;
        const downloaded = state.phase === "ready";
        state.phase = "installing";
        try {
            if (!downloaded) await io.download();
            const waits = () => unattended && io.busy();
            if (!waits()) {
                state.phase = "restarting";
                await io.settle();
            }
            if (waits()) state.phase = "ready";
            else await io.apply();
        } catch {
            state.phase = "failed";
        }
    }

    async function autoInstall() {
        if (io.auto() && !io.busy()) await run(true);
    }

    async function look() {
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
        if (checking || ["installing", "restarting", "ready"].includes(state.phase)) return;
        checking = true;
        await look();
        checking = false;
        await autoInstall();
    }

    return { check, install: () => run(false), autoInstall };
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { justUpdated, updater, type UpdateIo, type UpdateState } from "../../../../src/lib/modules/update.ts";

function setup(io: Partial<UpdateIo> = {}) {
    const state: UpdateState = { phase: "idle", version: null };
    let installs = 0;
    const actions = updater(state, {
        check: async () => "1.4.0",
        download: async () => {},
        settle: async () => {},
        apply: async () => {
            installs++;
        },
        auto: () => false,
        busy: () => false,
        ...io,
    });
    return { state, actions, installs: () => installs };
}

test("a found update waits for the user by default", async () => {
    const { state, actions, installs } = setup();
    await actions.check();
    assert.deepEqual(state, { phase: "available", version: "1.4.0" });
    assert.equal(installs(), 0);
    await actions.install();
    assert.equal(state.phase, "restarting");
    assert.equal(installs(), 1);
});

test("automatic updates install only once the island is free", async () => {
    let open = true;
    const { actions, installs } = setup({ auto: () => true, busy: () => open });
    await actions.check();
    assert.equal(installs(), 0);
    open = false;
    await actions.autoInstall();
    assert.equal(installs(), 1);
    await actions.check();
    await actions.autoInstall();
    assert.equal(installs(), 1);
});

test("no update, a failed check and a failed install are all told apart", async () => {
    const none = setup({ check: async () => null });
    await none.actions.check();
    assert.equal(none.state.phase, "current");
    await none.actions.install();
    assert.equal(none.installs(), 0);

    const offline = setup({
        check: async () => {
            throw new Error("offline");
        },
    });
    await offline.actions.check();
    assert.equal(offline.state.phase, "failed");

    const broken = setup({
        download: async () => {
            throw new Error("bad signature");
        },
    });
    await broken.actions.check();
    await broken.actions.install();
    assert.equal(broken.state.phase, "failed");
});

test("overlapping checks ask once", async () => {
    let calls = 0;
    const { actions } = setup({
        check: async () => {
            calls++;
            return null;
        },
    });
    await Promise.all([actions.check(), actions.check()]);
    assert.equal(calls, 1);
});

test("an automatic install waits if the island opens mid-download", async () => {
    let open = false;
    let downloads = 0;
    const { state, actions, installs } = setup({
        auto: () => true,
        busy: () => open,
        download: async () => {
            downloads++;
            open = true;
        },
    });
    await actions.check();
    assert.equal(state.phase, "ready");
    assert.equal(installs(), 0);
    open = false;
    await actions.autoInstall();
    assert.equal(installs(), 1);
    assert.equal(downloads, 1);
});

test("checking again keeps a found update, even offline", async () => {
    let offline = false;
    const { state, actions } = setup({
        check: async () => {
            if (offline) throw new Error("offline");
            return "1.4.0";
        },
    });
    await actions.check();
    offline = true;
    const again = actions.check();
    assert.equal(state.phase, "available");
    await again;
    assert.equal(state.phase, "available");
});

test("an automatic restart waits if the island opens while it is being announced", async () => {
    let open = false;
    const { state, actions, installs } = setup({
        auto: () => true,
        busy: () => open,
        settle: async () => {
            open = true;
        },
    });
    await actions.check();
    assert.equal(state.phase, "ready");
    assert.equal(installs(), 0);
});

test("only a first run on a new version counts as just updated", () => {
    assert.equal(justUpdated("v1.6.0", "v1.7.0", true), true);
    assert.equal(justUpdated("v1.7.0", "v1.7.0", true), false);
    assert.equal(justUpdated(null, "v1.7.0", true), true);
    assert.equal(justUpdated(null, "v1.7.0", false), false);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { createSaver } from "../../../../src/lib/modules/saver.ts";

function fakeClock() {
    let time = 0;
    let nextId = 1;
    const timers = new Map<number, { at: number; fn: () => void }>();
    return {
        now: () => time,
        after: (fn: () => void, ms: number) => {
            const id = nextId++;
            timers.set(id, { at: time + ms, fn });
            return id;
        },
        cancel: (id: number | ReturnType<typeof setTimeout>) => {
            timers.delete(id as number);
        },
        advance: (ms: number) => {
            const target = time + ms;
            while (true) {
                let earliestId: number | null = null;
                let earliestAt = Infinity;
                for (const [id, t] of timers) {
                    if (t.at <= target && t.at < earliestAt) {
                        earliestAt = t.at;
                        earliestId = id;
                    }
                }
                if (earliestId === null) break;
                const t = timers.get(earliestId)!;
                timers.delete(earliestId);
                time = t.at;
                t.fn();
            }
            time = target;
        },
    };
}

test("first touch writes immediately, coalesces in-flight touches, and reads lazily", async () => {
    const clock = fakeClock();
    let doc = "a";
    let reads = 0;
    const writes: { value: string; durable: boolean }[] = [];
    let releaseFirst!: () => void;

    const saver = createSaver({
        read: () => {
            reads += 1;
            return doc;
        },
        write: async (value, durable) => {
            writes.push({ value, durable });
            if (writes.length === 1) {
                await new Promise<void>((r) => {
                    releaseFirst = r;
                });
            }
        },
        now: clock.now,
        after: clock.after,
        cancel: clock.cancel,
    });

    saver.touch();
    assert.equal(reads, 1);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].value, "a");

    // Several touches while write 1 is in flight only mark dirty, never calling read()
    doc = "ab";
    saver.touch();
    doc = "abc";
    saver.touch();
    doc = "abcd";
    saver.touch();
    assert.equal(reads, 1);

    // Finish write 1 at t=0 (cost 0 -> gap 0 -> follow-up starts immediately)
    releaseFirst();
    await Promise.resolve();
    await Promise.resolve();

    assert.equal(reads, 2);
    assert.equal(writes.length, 2);
    assert.equal(writes[1].value, "abcd");
    saver.destroy();
});

test("adaptive gap grows with write cost and caps at 200ms", async () => {
    const clock = fakeClock();
    let doc = "1";
    const writes: string[] = [];
    let finish!: () => void;

    const saver = createSaver({
        read: () => doc,
        write: async (v) => {
            writes.push(v);
            await new Promise<void>((r) => {
                finish = r;
            });
        },
        now: clock.now,
        after: clock.after,
        cancel: clock.cancel,
    });

    saver.touch();
    // Simulate an 80ms slow write -> 4 * 80 = 320 -> capped at 200ms
    clock.advance(80);
    doc = "2";
    saver.touch();
    finish();
    await Promise.resolve();
    await Promise.resolve();

    assert.equal(writes.length, 1);
    clock.advance(199);
    assert.equal(writes.length, 1);
    clock.advance(1);
    assert.equal(writes.length, 2);
    assert.equal(writes[1], "2");
    finish();
    saver.destroy();
});

test("flush is gapless and durable, and failed writes retry on next touch", async () => {
    const clock = fakeClock();
    let shouldFail = true;
    const writes: { v: string; durable: boolean }[] = [];

    const saver = createSaver({
        read: () => "hello",
        write: async (v, durable) => {
            if (shouldFail) throw new Error("disk full");
            writes.push({ v, durable });
        },
        now: clock.now,
        after: clock.after,
        cancel: clock.cancel,
    });

    saver.touch();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(saver.failed(), true);
    assert.equal(writes.length, 0);

    shouldFail = false;
    await saver.flush();
    assert.equal(saver.failed(), false);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].durable, true);
    saver.destroy();
});

test("pending(300) flips only after 300ms while a write is still in flight", async () => {
    const clock = fakeClock();
    let finish!: () => void;

    const saver = createSaver({
        read: () => "x",
        write: async () => {
            await new Promise<void>((r) => {
                finish = r;
            });
        },
        now: clock.now,
        after: clock.after,
        cancel: clock.cancel,
    });

    saver.touch();
    assert.equal(saver.pending(300), false);
    clock.advance(299);
    assert.equal(saver.pending(300), false);
    clock.advance(1);
    assert.equal(saver.pending(300), true);

    finish();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(saver.pending(300), false);
    saver.destroy();
});

test("createSaver handles read() errors, dirty(), destroy(), and default timers", async () => {
    const clock = fakeClock();
    let shouldThrow = true;
    const saver = createSaver({
        read: () => {
            if (shouldThrow) throw new Error("read fail");
            return "ok";
        },
        write: async () => {},
        now: clock.now,
        after: clock.after,
        cancel: clock.cancel,
    });

    assert.equal(saver.dirty(), false);
    assert.equal(saver.pending(100), false);
    saver.touch();
    assert.equal(saver.failed(), true);
    assert.equal(saver.dirty(), true);

    shouldThrow = false;
    await saver.flush();
    assert.equal(saver.failed(), false);
    assert.equal(saver.dirty(), false);

    // Destroy clears pending gap timer and ignores subsequent touches
    let writes = 0;
    const saver2 = createSaver({
        read: () => "v",
        write: async () => {
            writes++;
            clock.advance(20);
        },
        now: clock.now,
        after: clock.after,
        cancel: clock.cancel,
    });
    saver2.touch();
    await Promise.resolve();
    await Promise.resolve();
    saver2.touch();
    saver2.destroy();
    saver2.touch();
    clock.advance(500);
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(writes, 1);

    // Default clock/timer options work without overrides
    const saverDefault = createSaver({
        read: () => "def",
        write: async () => {},
    });
    saverDefault.touch();
    await saverDefault.flush();
    saverDefault.destroy();
});

test("createSaver flushes cleanly when called during an in-flight write and re-writes dirty edits", async () => {
    let resolveFirst!: () => void;
    let calls = 0;
    let value = "v1";
    const written: string[] = [];
    const saver = createSaver({
        read: () => value,
        write: async (v) => {
            calls++;
            if (calls === 1) await new Promise<void>((r) => (resolveFirst = r));
            written.push(v);
        },
    });
    saver.touch();
    value = "v2";
    saver.touch();
    const flushing = saver.flush();
    resolveFirst();
    await flushing;
    assert.deepEqual(written, ["v1", "v2"]);
    saver.destroy();
});

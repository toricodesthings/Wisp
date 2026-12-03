export type TimerHandle = number | ReturnType<typeof setTimeout>;

export type SaverOptions<T> = {
    read: () => T;
    write: (value: T, durable: boolean) => Promise<void>;
    now?: () => number;
    after?: (fn: () => void, ms: number) => TimerHandle;
    cancel?: (id: TimerHandle) => void;
    onState?: () => void;
    durableEveryMs?: number;
};

export type Saver = {
    touch: () => void;
    flush: () => Promise<void>;
    pending: (ms: number) => boolean;
    failed: () => boolean;
    dirty: () => boolean;
    destroy: () => void;
};

export function createSaver<T>(opts: SaverOptions<T>): Saver {
    const now = opts.now ?? (() => Date.now());
    const after = opts.after ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
    const cancel = opts.cancel ?? ((id: TimerHandle) => clearTimeout(id));
    const durableEveryMs = opts.durableEveryMs ?? 5000;

    let isDirty = false;
    let inFlight: Promise<void> | null = null;
    let dirtySince: number | null = null;
    let lastError = false;
    let lastGapMs = 0;
    let lastFinishMs = -Infinity;
    let lastDurableMs = -Infinity;
    let gapTimer: TimerHandle | null = null;
    let destroyed = false;

    function clearGap() {
        if (gapTimer !== null) {
            cancel(gapTimer);
            gapTimer = null;
        }
    }

    function notify() {
        opts.onState?.();
    }

    function startWrite(durable: boolean): Promise<void> {
        clearGap();
        const start = now();
        isDirty = false;
        const needDurable = durable || start - lastDurableMs >= durableEveryMs;
        let snapshot: T;
        try {
            snapshot = opts.read();
        } catch {
            isDirty = true;
            lastError = true;
            notify();
            return Promise.resolve();
        }

        const run = (async () => {
            try {
                await opts.write(snapshot, needDurable);
                const end = now();
                const cost = Math.max(0, end - start);
                lastFinishMs = end;
                if (needDurable) lastDurableMs = end;
                lastGapMs = Math.min(200, Math.max(0, Math.round(cost * 4)));
                lastError = false;
                if (!isDirty) dirtySince = null;
            } catch {
                isDirty = true;
                lastError = true;
                lastGapMs = 0;
            } finally {
                inFlight = null;
                notify();
                if (!destroyed && isDirty && !lastError) {
                    schedule(false);
                }
            }
        })();

        inFlight = run;
        notify();
        return run;
    }

    function schedule(immediate: boolean) {
        if (destroyed || inFlight) return;
        const elapsed = now() - lastFinishMs;
        const wait = immediate || lastError ? 0 : Math.max(0, lastGapMs - elapsed);
        if (wait <= 0) {
            void startWrite(false);
        } else {
            clearGap();
            gapTimer = after(() => {
                gapTimer = null;
                if (!destroyed && isDirty && !inFlight) void startWrite(false);
            }, wait);
        }
    }

    function touch() {
        if (destroyed) return;
        const t = now();
        if (dirtySince === null) dirtySince = t;
        isDirty = true;
        if (!inFlight) {
            schedule(lastError);
        } else {
            notify();
        }
    }

    async function flush(): Promise<void> {
        clearGap();
        if (inFlight) await inFlight;
        if (isDirty) {
            await startWrite(true);
            if (inFlight) await inFlight;
        }
    }

    function pending(ms: number): boolean {
        if (dirtySince === null) return false;
        return (isDirty || inFlight !== null) && now() - dirtySince >= ms;
    }

    function failed(): boolean {
        return lastError;
    }

    function dirty(): boolean {
        return isDirty || inFlight !== null;
    }

    function destroy() {
        destroyed = true;
        clearGap();
    }

    return { touch, flush, pending, failed, dirty, destroy };
}

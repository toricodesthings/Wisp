import { trackWaveform, watchAudioLevels, type VisualizerFrame } from "../platform/waveform.ts";
import { WAVE_BUCKETS } from "./silkWave.ts";

const EMPTY_PEAKS = Array.from({ length: WAVE_BUCKETS }, () => 0);
const EMPTY_OBSERVED = Array.from({ length: WAVE_BUCKETS }, () => false);

let peaks = $state.raw<number[]>([...EMPTY_PEAKS]);
let observed = $state.raw<boolean[]>([...EMPTY_OBSERVED]);
let loadedHash = $state(0);
let loadSeq = 0;

type FrameListener = (frame: VisualizerFrame) => void;
const listeners = new Set<FrameListener>();
let stopChannel: (() => void) | null = null;

function syncChannel() {
    if (listeners.size > 0 && !stopChannel) {
        stopChannel = watchAudioLevels((frame) => {
            for (const fn of listeners) fn(frame);
        });
    } else if (listeners.size === 0 && stopChannel) {
        stopChannel();
        stopChannel = null;
    }
}

const same = <T>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((v, i) => v === b[i]);

// Assigns only when a bucket changed, so an unchanged poll wakes nothing downstream.
function replace(nextPeaks: readonly number[], nextObserved: readonly boolean[]) {
    if (!same(peaks, nextPeaks)) peaks = [...nextPeaks];
    if (!same(observed, nextObserved)) observed = [...nextObserved];
}

export const waveform = {
    get peaks() {
        return peaks;
    },
    get observed() {
        return observed;
    },
    get loadedHash() {
        return loadedHash;
    },
    /** Direct frame subscription for compositor-only updates (zero Svelte re-renders). */
    subscribe(fn: FrameListener): () => void {
        listeners.add(fn);
        syncChannel();
        return () => {
            listeners.delete(fn);
            syncChannel();
        };
    },
    follow(hash: number, playing: boolean): (() => void) | undefined {
        const first = this.loadTrack(hash);
        if (!hash || !playing) return;
        let id = 0;
        let stopped = false;
        const stop = () => {
            stopped = true;
            clearInterval(id);
        };
        // A sealed track can't change any more, so polling ends once all 78 buckets are observed.
        void first.then((sealed) => {
            if (sealed || stopped) return;
            id = window.setInterval(() => void this.loadTrack(hash).then((done) => done && stop()), 150);
        });
        return stop;
    },
    async loadTrack(hash: number): Promise<boolean> {
        const seq = ++loadSeq;
        if (!hash) {
            loadedHash = 0;
            replace(EMPTY_PEAKS, EMPTY_OBSERVED);
            return false;
        }
        const snap = await trackWaveform(hash);
        if (seq !== loadSeq) return false;
        loadedHash = hash;
        if (snap && snap.peaks.length === WAVE_BUCKETS && snap.observed.length === WAVE_BUCKETS) {
            replace(snap.peaks, snap.observed);
            return snap.observed.every(Boolean);
        }
        replace(EMPTY_PEAKS, EMPTY_OBSERVED);
        return false;
    },
};

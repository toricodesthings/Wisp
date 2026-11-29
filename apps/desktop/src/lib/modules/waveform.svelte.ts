import { trackWaveform, watchAudioLevels, type VisualizerFrame } from "../platform/waveform.ts";
import { WAVE_BUCKETS } from "./silkWave.ts";

const EMPTY_PEAKS = Array.from({ length: WAVE_BUCKETS }, () => 0);
const EMPTY_OBSERVED = Array.from({ length: WAVE_BUCKETS }, () => false);
const EMPTY_BARS16 = () => Array.from({ length: 16 }, () => 0);

let bands5 = $state<[number, number, number, number, number]>([0, 0, 0, 0, 0]);
let bars16 = $state<number[]>(EMPTY_BARS16());
let rms = $state(0);
let peaks = $state<number[]>([...EMPTY_PEAKS]);
let observed = $state<boolean[]>([...EMPTY_OBSERVED]);
let loadedHash = $state(0);

type FrameListener = (frame: VisualizerFrame) => void;
const listeners = new Set<FrameListener>();
let stopChannel: (() => void) | null = null;
let reactiveWatchers = 0;

function syncChannel() {
    const needed = listeners.size > 0 || reactiveWatchers > 0;
    if (needed && !stopChannel) {
        stopChannel = watchAudioLevels((frame) => {
            for (const fn of listeners) fn(frame);
            if (reactiveWatchers > 0) {
                bands5 = frame.bands5;
                bars16 = frame.bars16;
                rms = frame.rms;
            }
        });
    } else if (!needed && stopChannel) {
        stopChannel();
        stopChannel = null;
        bands5 = [0, 0, 0, 0, 0];
        bars16 = EMPTY_BARS16();
        rms = 0;
    }
}

export const waveform = {
    get bands5() {
        return bands5;
    },
    get bars16() {
        return bars16;
    },
    get rms() {
        return rms;
    },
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
    /** Keeps reactive `bars16`/`bands4` updated while a component (e.g. Music) is mounted. */
    watchReactive(): () => void {
        reactiveWatchers += 1;
        syncChannel();
        return () => {
            reactiveWatchers = Math.max(0, reactiveWatchers - 1);
            syncChannel();
        };
    },
    async loadTrack(hash: number) {
        if (!hash) {
            loadedHash = 0;
            peaks = [...EMPTY_PEAKS];
            observed = [...EMPTY_OBSERVED];
            return;
        }
        const snap = await trackWaveform(hash);
        loadedHash = hash;
        if (snap && snap.peaks.length === WAVE_BUCKETS && snap.observed.length === WAVE_BUCKETS) {
            peaks = snap.peaks;
            observed = snap.observed;
        } else {
            peaks = [...EMPTY_PEAKS];
            observed = [...EMPTY_OBSERVED];
        }
    },
};

import { trackWaveform, watchAudioLevels, type VisualizerFrame } from "../platform/waveform.ts";
import { WAVE_BUCKETS } from "./silkWave.ts";

const EMPTY_PEAKS = Array.from({ length: WAVE_BUCKETS }, () => 0);
const EMPTY_OBSERVED = Array.from({ length: WAVE_BUCKETS }, () => false);

let peaks = $state<number[]>([...EMPTY_PEAKS]);
let observed = $state<boolean[]>([...EMPTY_OBSERVED]);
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
        void this.loadTrack(hash);
        if (!hash || !playing) return;
        const id = window.setInterval(() => void this.loadTrack(hash), 150);
        return () => clearInterval(id);
    },
    async loadTrack(hash: number) {
        const seq = ++loadSeq;
        if (!hash) {
            loadedHash = 0;
            peaks = [...EMPTY_PEAKS];
            observed = [...EMPTY_OBSERVED];
            return;
        }
        const snap = await trackWaveform(hash);
        if (seq !== loadSeq) return;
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

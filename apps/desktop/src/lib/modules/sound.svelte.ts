import {
    getSoundState,
    onSound,
    setMute,
    setOutput,
    setVolume,
    type AudioDevice,
    type SoundPayload,
} from "../platform/sound.ts";

let devices = $state<AudioDevice[]>([]);
let current = $state("");
let volume = $state(0.68);
let muted = $state(false);
let switchFailed = $state(false);

function apply(p: SoundPayload) {
    devices = p.devices;
    current = p.current;
    volume = p.volume;
    muted = p.muted;
}

$effect.root(() => {
    void getSoundState().then((s) => {
        if (s) apply(s);
    });
    $effect(() => onSound(apply));
});

export const sound = {
    get devices() {
        return devices;
    },
    get current() {
        return current;
    },
    get activeDevice() {
        return devices.find((d) => d.id === current) ?? devices[0] ?? null;
    },
    get volume() {
        return volume;
    },
    get muted() {
        return muted;
    },
    get switchFailed() {
        return switchFailed;
    },
    async pickOutput(id: string) {
        const ok = await setOutput(id);
        if (!ok) {
            switchFailed = true;
        } else {
            current = id;
        }
    },
    setVolume(v: number) {
        const clamped = Math.min(1, Math.max(0, v));
        volume = clamped;
        void setVolume(clamped);
    },
    toggleMute() {
        muted = !muted;
        void setMute(muted);
    },
};

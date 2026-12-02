import { NEUTRAL, RANGES, type Param, type Params } from "./rig.ts";

export type Face = Partial<Record<Param, number>>;

// The resting face the user shapes; every emotion is drawn on top of it, so only poses Neutral already holds belong here.
export const FACE: { title: string; items: { key: Param; label: string }[] }[] = [
    {
        title: "Eyes",
        items: [
            { key: "open", label: "Openness" },
            { key: "pupil", label: "Pupil" },
            { key: "spark", label: "Sparkle" },
            { key: "glow", label: "Glow" },
        ],
    },
    {
        title: "Lids",
        items: [
            { key: "lidTilt", label: "Tilt" },
            { key: "lidArch", label: "Arch" },
            { key: "lowerLift", label: "Lower lid" },
            { key: "smile", label: "Smile" },
        ],
    },
    {
        title: "Brows",
        items: [
            { key: "browLift", label: "Height" },
            { key: "browTilt", label: "Tilt" },
            { key: "browArch", label: "Arch" },
            { key: "browSkew", label: "Skew" },
        ],
    },
    {
        title: "Head",
        items: [
            { key: "headTilt", label: "Tilt" },
            { key: "track", label: "Attention" },
        ],
    },
];

const KEYS = new Set<Param>(FACE.flatMap((g) => g.items.map((i) => i.key)));

export const faceStep = (key: Param) => (RANGES[key][1] - RANGES[key][0]) / 100;

export const faceValue = (face: Face, key: Param): number => face[key] ?? NEUTRAL[key];

/** Sets one value; landing within a step of Neutral drops it, so an untouched face stays `{}`. */
export function withFace(face: Face, key: Param, value: number): Face {
    const { [key]: _, ...rest } = face;
    return Math.abs(value - NEUTRAL[key]) < faceStep(key) / 2 ? rest : { ...rest, [key]: value };
}

export function parseFace(value: unknown): Face {
    if (!value || typeof value !== "object") return {};
    const out: Face = {};
    for (const [key, v] of Object.entries(value)) {
        if (!KEYS.has(key as Param) || typeof v !== "number" || !Number.isFinite(v)) continue;
        const [lo, hi] = RANGES[key as Param];
        out[key as Param] = Math.min(hi, Math.max(lo, v));
    }
    return out;
}

export const pose = (face: Face, params: Partial<Params> = {}): Params => ({ ...NEUTRAL, ...face, ...params });

import { TINTS, type Mode, type TintName } from "./mascot/rig.ts";

export const GROUND: Record<Mode, string> = { dark: "#070e1a", day: "#f8f6f3" };
export const MIN_CONTRAST = 4.5;

type Rgb = [number, number, number];

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Rgb;

function luminance(hex: string): number {
    const [r, g, b] = rgb(hex).map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

function pickInk(accent: string, preferred: string): string {
    if (contrast(accent, preferred) >= MIN_CONTRAST) return preferred;
    return contrast(accent, "#000000") >= contrast(accent, "#ffffff") ? "#000000" : "#ffffff";
}

// Starts from the tint's own colour and walks it away from the ground until the text and lit fills stay readable.
export function accentFor(tint: TintName, mode: Mode): { accent: string; ink: string } {
    const set = TINTS[tint][mode];
    const ground = GROUND[mode];
    const base = rgb(mode === "dark" ? set.glow : set.irisMid);
    const away: Rgb = mode === "dark" ? [255, 255, 255] : [0, 0, 0];
    let accent = toHex(base);
    for (let t = 0.05; contrast(accent, ground) < MIN_CONTRAST && t <= 1; t += 0.05) {
        accent = toHex(mix(base, away, t));
    }
    return { accent, ink: pickInk(accent, mode === "dark" ? set.pupil : "#fffaf3") };
}

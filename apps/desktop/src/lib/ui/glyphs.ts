const rays = (cx: number, cy: number, r1: number, r2: number, n = 8) =>
    Array.from({ length: n }, (_, k) => {
        const a = (k * 2 * Math.PI) / n;
        const p = (r: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
        return `M${p(r1)}L${p(r2)}`;
    }).join("");

const flake = (x: number, y: number, r: number) => {
    const dx = (r * 0.866).toFixed(2);
    return `M${x} ${y - r}v${2 * r}M${x - Number(dx)} ${y - r / 2}l${2 * Number(dx)} ${r}M${x - Number(dx)} ${y + r / 2}l${2 * Number(dx)} ${-r}`;
};

const CLOUD = "M7.5 17.5a4 4 0 1 1 .9-7.9A5.2 5.2 0 0 1 18 11a3.3 3.3 0 0 1-.5 6.5z";
const CLOUD_HI = "M7.5 15a3.8 3.8 0 1 1 .9-7.5A5 5 0 0 1 17.6 9a3 3 0 0 1-.6 6z";
const PUFF = "M9 19.5a3.5 3.5 0 1 1 .8-6.9 4.6 4.6 0 0 1 8.6.9 3 3 0 0 1-.4 6z";

// `{i}` becomes a per-instance id, so every glyph's gradients and masks stay its own.
const fade = (id: string, top: string, low: string) =>
    `<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(${top})"/><stop offset="1" stop-color="var(${low})"/></linearGradient>`;
const SUN = `${fade("{i}s", "--wx-sun-top", "--wx-sun-low")}<radialGradient id="{i}a"><stop offset=".4" stop-color="var(--wx-sun)" stop-opacity=".3"/><stop offset="1" stop-color="var(--wx-sun)" stop-opacity="0"/></radialGradient>`;
// A front shape cuts a real gap out of whatever sits behind it: no outline colour to clash with the surface.
const cut = (d: string) =>
    `<mask id="{i}m" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="white"/><path d="${d}" fill="black" stroke="black" stroke-width="2.6"/></mask>`;
const horizon = (arrow: string) =>
    `<path d="M7.5 15.5a4.5 4.5 0 0 1 9 0z" fill="var(--wx-sun)"/><path d="M4 15.5h16M7.5 19h9" stroke="var(--ink-soft)" stroke-width="1.6" fill="none"/><path d="${arrow}" stroke="var(--ink-soft)" stroke-width="2.1" fill="none"/>`;

// Each condition keeps its own silhouette, so colour is never the only difference.
export const GLYPHS = {
    sun: `<defs>${SUN}</defs><circle cx="12" cy="12" r="10" fill="url(#{i}a)"/><path d="${rays(12, 12, 6.7, 8.6)}" stroke="var(--wx-ray)" stroke-width="1.7" fill="none"/><circle cx="12" cy="12" r="4.4" fill="url(#{i}s)"/>`,
    moon: `<path d="M17.5 14.5A6.5 6.5 0 0 1 9.5 6.5a6.5 6.5 0 1 0 8 8z" fill="var(--wx-moon)"/>`,
    cloud: `<defs>${fade("{i}c", "--wx-cloud", "--wx-cloud-belly")}${cut(CLOUD)}</defs><g transform="translate(-.96 -.96) scale(1.08)"><g mask="url(#{i}m)"><path d="${CLOUD}" transform="translate(6 -2.6) scale(.78)" fill="var(--wx-cloud-back)"/></g><path d="${CLOUD}" fill="url(#{i}c)"/></g>`,
    partly: `<defs>${SUN}${fade("{i}c", "--wx-cloud", "--wx-cloud-belly")}${cut(PUFF)}</defs><g mask="url(#{i}m)"><circle cx="9.3" cy="9.2" r="7.5" fill="url(#{i}a)"/><path d="${rays(9.3, 9.2, 5.2, 6.7)}" stroke="var(--wx-ray)" stroke-width="1.5" fill="none"/><circle cx="9.3" cy="9.2" r="3.4" fill="url(#{i}s)"/></g><path d="${PUFF}" fill="url(#{i}c)"/>`,
    rain: `<defs>${fade("{i}c", "--wx-wet", "--wx-wet-belly")}</defs><path d="${CLOUD_HI}" fill="url(#{i}c)"/><path d="m9 17.6-1 2.3M12.5 17.6l-1 2.3M16 17.6l-1 2.3" stroke="var(--wx-rain)" stroke-width="1.9" fill="none"/>`,
    snow: `<defs>${fade("{i}c", "--wx-wet", "--wx-wet-belly")}</defs><path d="${CLOUD_HI}" fill="url(#{i}c)"/><path d="${flake(8.4, 19.6, 2.6)}${flake(15.6, 19.6, 2.6)}" stroke="var(--wx-snow)" stroke-width="1.5" fill="none"/>`,
    flake: `<path d="${flake(12, 12, 7.5)}" stroke="var(--wx-snow)" stroke-width="2.4" fill="none"/>`,
    drop: `<path d="M12 4.5s5.5 6 5.5 9.8a5.5 5.5 0 0 1-11 0C6.5 10.5 12 4.5 12 4.5z" fill="var(--wx-rain)"/>`,
    sunset: horizon("M12 2.5v7M8.6 6.4 12 9.6l3.4-3.2"),
    sunrise: horizon("M12 9.6V2.5M8.6 5.7 12 2.5l3.4 3.2"),
};

export type GlyphName = keyof typeof GLYPHS;

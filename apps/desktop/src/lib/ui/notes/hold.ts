import type { TransitionConfig } from "svelte/transition";
import { still } from "../motion.ts";

export function hold(node: HTMLElement): TransitionConfig {
    const now = [...node.querySelectorAll<HTMLElement>(".settle")].map((el) => {
        const { opacity, translate, scale } = getComputedStyle(el);
        return { el, look: { opacity, translate, scale } };
    });
    for (const { el, look } of now) Object.assign(el.style, look);
    node.dataset.leaving = "true";
    node.style.cssText += ";position:absolute;inset:0;pointer-events:none";
    return { duration: still() ? 140 : 260, css: (t: number) => `opacity:${t * t}` };
}

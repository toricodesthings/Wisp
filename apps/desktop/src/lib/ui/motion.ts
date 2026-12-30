import { tick } from "svelte";
import { cubicOut } from "svelte/easing";
import type { TransitionConfig } from "svelte/transition";

export const still = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.calm === "true";

/** Exit for a float. It starts from the current look, so closing early never flashes to full. */
export function fold(node: Element): TransitionConfig {
    const style = getComputedStyle(node);
    const opacity = Number(style.opacity);
    const scale = Number.parseFloat(style.scale) || 1;
    const end = still() ? scale : Math.min(scale, 0.97);
    return {
        duration: 140,
        easing: cubicOut,
        css: (t) => `opacity: ${opacity * t}; scale: ${end + (scale - end) * t}`,
    };
}

/** Runs `update`, then slides every `[attr]` element from where it was to its new place. */
export async function flip(
    container: HTMLElement,
    attr: string,
    update: () => void,
    lifted?: { id: string; rect: DOMRect },
): Promise<void> {
    const nodes = () => [...container.querySelectorAll<HTMLElement>(`[${attr}]`)];
    const idOf = (el: HTMLElement) => el.getAttribute(attr) ?? "";
    const before = new Map(nodes().map((el) => [idOf(el), el.getBoundingClientRect()]));
    if (lifted) before.set(lifted.id, lifted.rect);
    update();
    await tick();
    const moved = nodes();
    for (const el of moved) for (const a of el.getAnimations()) if (a.id === "flip") a.cancel();
    if (still()) return;
    const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-fold");
    const after = moved.map((el) => el.getBoundingClientRect());
    moved.forEach((el, i) => {
        const from = before.get(idOf(el));
        if (!from) return;
        const dx = from.left - after[i].left;
        const dy = from.top - after[i].top;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        const zIndex = lifted?.id === idOf(el) ? "2" : "auto";
        el.animate(
            [
                { translate: `${dx}px ${dy}px`, zIndex },
                { translate: "0px 0px", zIndex },
            ],
            { id: "flip", duration: 200, easing },
        );
    });
}

export function hold(node: HTMLElement) {
    const calm =
        matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.calm === "true";
    node.dataset.leaving = "true";
    node.style.cssText += ";position:absolute;inset:0;pointer-events:none";
    return { duration: calm ? 0 : 260, css: (t: number) => `opacity:${t * t}` };
}

import { invoke, isTauri } from "@tauri-apps/api/core";

const fit = (width: number, height: number) => invoke("fit", { width, height }).catch(console.error);

export function fitWindow(el: HTMLElement) {
    if (!isTauri()) return;
    // A hidden webview may never deliver ResizeObserver callbacks, and the window only shows after the first fit.
    fit(el.offsetWidth, el.offsetHeight);
    const observer = new ResizeObserver(([entry]) => {
        const [box] = entry.borderBoxSize;
        fit(box.inlineSize, box.blockSize);
    });
    observer.observe(el);
    return () => observer.disconnect();
}

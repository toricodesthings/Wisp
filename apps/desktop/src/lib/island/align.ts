export type WingMeasure = {
    top: number;
    baseTop: number | null;
    topRowCenter: number;
    lineCenter: number | null;
    lineMarginTop: number;
};

export type Measures = {
    anchorBase: number;
    ascent: number;
    underCenter: number;
    wings: WingMeasure[];
};

export function alignWings(m: Measures): { wingTops: number[]; lineShifts: number[] } {
    const mid = m.anchorBase - m.ascent / 2;
    const wingTops: number[] = [];
    const lineShifts: number[] = [];
    for (const w of m.wings) {
        const wingTop = w.baseTop !== null ? m.anchorBase - (w.baseTop - w.top) : mid - (w.topRowCenter - w.top);
        wingTops.push(wingTop);
        if (w.lineCenter === null) {
            lineShifts.push(w.lineMarginTop);
        } else {
            const shiftedLineCenter = w.lineCenter + (wingTop - w.top);
            lineShifts.push(w.lineMarginTop + m.underCenter - shiftedLineCenter);
        }
    }
    return { wingTops, lineShifts };
}

export function alignShelf(el: HTMLElement) {
    let canvas: HTMLCanvasElement | null = null;

    const run = () => {
        if (el.dataset.layout !== "horizon") return;
        const anchor = el.querySelector<HTMLElement>("[data-anchor]");
        const baseEl = anchor?.querySelector<HTMLElement>(".base");
        const underEl = el.querySelector<HTMLElement>(".under");
        if (!anchor || !baseEl || !underEl) return;

        const box = el.getBoundingClientRect();
        const anchorBase = baseEl.getBoundingClientRect().top - box.top;
        const u = underEl.getBoundingClientRect();
        const underCenter = (u.top + u.bottom) / 2 - box.top;

        canvas ??= document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        const cs = getComputedStyle(anchor);
        let ascent = parseFloat(cs.fontSize) * 0.72;
        if (ctx) {
            ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const measured = ctx.measureText("0123456789").actualBoundingBoxAscent;
            if (measured > 0) ascent = measured;
        }

        const wingEls = [...el.querySelectorAll<HTMLElement>(".wing")];
        const wings: WingMeasure[] = wingEls.map((wing) => {
            const top = wing.getBoundingClientRect().top - box.top;
            const fb = wing.querySelector<HTMLElement>(".base");
            const topRow = wing.querySelector<HTMLElement>(".w-top");
            const tr = topRow?.getBoundingClientRect();
            const line = wing.querySelector<HTMLElement>(".w-line");
            const lr = line?.getBoundingClientRect();
            return {
                top,
                baseTop: fb ? fb.getBoundingClientRect().top - box.top : null,
                topRowCenter: tr ? (tr.top + tr.bottom) / 2 - box.top : top,
                lineCenter: lr ? (lr.top + lr.bottom) / 2 - box.top : null,
                lineMarginTop: line ? parseFloat(getComputedStyle(line).marginTop) || 0 : 0,
            };
        });

        const { wingTops, lineShifts } = alignWings({ anchorBase, ascent, underCenter, wings });
        wingEls.forEach((wing, i) => {
            wing.style.top = `${wingTops[i]}px`;
            const line = wing.querySelector<HTMLElement>(".w-line");
            if (line) line.style.marginTop = `${lineShifts[i]}px`;
        });
    };

    run();
    const ro = new ResizeObserver(run);
    ro.observe(el);
    const mo = new MutationObserver(run);
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-layout"] });
    void document.fonts?.ready.then(run);

    return () => {
        ro.disconnect();
        mo.disconnect();
    };
}

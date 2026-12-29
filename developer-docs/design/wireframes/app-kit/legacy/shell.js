// Builders for the Open shelf as built in 0.2.0, shared by drafts that add a page to it.
(function () {
    const { icon, wisp, spec } = Kit;

    // Pins every wing to the centre: its figure shares the anchor's baseline, its line sits level with the line under the anchor.
    function align() {
        for (const shelf of document.querySelectorAll(".shelf")) {
            const box = shelf.getBoundingClientRect();
            const w = shelf.querySelector(".wisp-slot").getBoundingClientRect();
            const eye = w.top + w.height * 0.61 - box.top;
            shelf.style.setProperty("--eye", `${eye}px`);
            const anchor = shelf.querySelector(".anchor");
            const guides = [["Eye line", eye]];
            const base = anchor.querySelector(".base").getBoundingClientRect().top - box.top;
            const u = shelf.querySelector(".under").getBoundingClientRect();
            const under = (u.top + u.bottom) / 2 - box.top;
            for (const wing of shelf.querySelectorAll(".wing")) {
                const wt = wing.getBoundingClientRect().top;
                const fb = wing.querySelector(".base");
                wing.style.top = `${base - (fb.getBoundingClientRect().top - wt)}px`;
                const line = wing.querySelector(".w-line");
                const l = line.getBoundingClientRect();
                line.style.marginTop = `${under - ((l.top + l.bottom) / 2 - box.top)}px`;
            }
            guides.push(["Baseline", base], ["Caption line", under]);
            if (!spec) continue;
            shelf.insertAdjacentHTML(
                "beforeend",
                `<div class="guide v"></div>` +
                    guides.map(([n, y]) => `<div class="guide h" style="top:${y}px"><span>${n} · ${Math.round(y)}</span></div>`).join(""),
            );
        }
    }

    const PAGES = [
        ["home", "Home"],
        ["clock", "Clock"],
        ["partly", "Weather"],
    ];
    const BAR_SLOTS = 5;
    // Mirrors Tabs: the bar holds BAR_SLOTS pages, the rest sit behind a More slot that wears the active overflow page.
    const corners = (active, pages = PAGES, barSlots = BAR_SLOTS) => {
        const split = pages.length > barSlots ? barSlots - 1 : pages.length;
        const bar = pages.slice(0, split);
        const more = pages.slice(split);
        const tab = ([i, l], on, text) =>
            `<span class="tab${on ? " on" : ""}" aria-label="${text}">${icon(i, 19)}${on ? `<span class="text">${text}</span>` : ""}</span>`;
        const inMore = more.find(([, l]) => l === active);
        const slots = bar.map((p) => tab(p, p[1] === active, p[1])).concat(more.length ? [tab(inMore || ["more", "More"], !!inMore, inMore ? inMore[1] : "More")] : []);
        return `<div class="corner l"><div class="tabs" data-spec="Pages · ${active} is ${active === "Home" ? "first" : "active"}">${slots.join("")}</div></div>
        <div class="corner r"><div class="tabs"><span class="tab" aria-label="Settings">${icon("cog", 19)}</span></div></div>`;
    };

    const anchor = (main, sub = "") =>
        `<div class="display anchor" data-spec="Anchor · digits on the axis" data-spec-tag="below">${sub ? `<span class="sub ghost" aria-hidden="true">${sub}</span>` : ""}${main}<span class="base"></span>${sub ? `<span class="sub">${sub}</span>` : ""}</div>`;
    const core = (pose, extra, anchorHtml, under) =>
        `<div class="core"><div data-spec="Wisp · {h}px">${wisp(pose, 64, extra)}</div>${anchorHtml}<div class="under">${under}</div></div>`;
    const orb = (i, style = "") => `<div class="orb big" style="${style}">${icon(i, 19)}</div>`;
    const widget = (side, lead, fig, unit, line, label) =>
        `<div class="wing ${side}" data-spec="${label} · {w}"><div class="w-top">${lead}<div class="display fig">${fig}<span class="base"></span>${unit ? `<span class="sub">${unit}</span>` : ""}</div></div><div class="w-line">${line}</div></div>`;
    const switcher = (items, on) =>
        `<div class="bottom switch" data-spec="View switcher · same as Clock's"><span class="seg">${items
            .map(([i, l]) => `<span class="${l === on ? "on" : ""}">${icon(i, 15)}${l}</span>`)
            .join("")}</span></div>`;
    const shelf = (inner, cls = "") => `<div class="shelf glass ${cls}">${inner}</div>`;
    const deg = (c) => `${c < 0 ? "−" : ""}${Math.abs(c)}°`;

    window.Shell = { align, corners, anchor, core, orb, widget, switcher, shelf, deg };
})();

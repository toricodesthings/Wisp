// Shared Notes wireframe kit: 7-page header, editor icons, one plausible notebook, the format bar and the rich document,
// so the three drafts compare 1:1.
(function () {
    const { icon: kitIcon, wisp } = Kit;

    const EXTRA = {
        search: '<circle cx="11" cy="11" r="6"/><path d="m19.5 19.5-3.8-3.8"/>',
        bold: '<path d="M7.5 5h5.5a3.5 3.5 0 0 1 0 7H7.5zM7.5 12h6.5a3.5 3.5 0 0 1 0 7H7.5z"/>',
        italic: '<path d="M18 5h-7.5M13.5 19H6M14.5 5l-5 14"/>',
        underline: '<path d="M7 4.5V11a5 5 0 0 0 10 0V4.5M5.5 19.5h13"/>',
        strike: '<path d="M16 6.5A4 4 0 0 0 12.5 5H11a3 3 0 0 0-1.5 5.6M14.5 13.5A3 3 0 0 1 13 19h-2a4 4 0 0 1-3.5-2M4.5 12h15"/>',
        highlight: '<path d="m9.5 11.5-5 5V19h7l2.5-2.5"/><path d="m19.5 11.5-4.2 4.2a1.6 1.6 0 0 1-2.3 0l-4.2-4.2a1.6 1.6 0 0 1 0-2.3L13 5"/>',
        list: '<path d="M9.5 6.5h10M9.5 12h10M9.5 17.5h10"/><path d="M5 6.5h.01M5 12h.01M5 17.5h.01" stroke-width="2.6"/>',
        olist: '<path d="M10.5 6.5h9M10.5 12h9M10.5 17.5h9"/><path d="M4.5 5h1.2v4M4.5 9h2.4M7 18.8H4.5c0-1.3 2.4-1.9 2.4-3 0-.7-.6-1.1-1.2-1.1-.6 0-1 .3-1.2.7"/>',
        todo: '<rect x="3.5" y="4.5" width="6" height="6" rx="1.6"/><path d="m4.8 16.5 1.6 1.6 2.8-3.1M12.5 7.5h8M12.5 17h8"/>',
        link: '<path d="M10 13.5a4.5 4.5 0 0 0 6.6.4l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4l-1.4 1.4"/><path d="M14 10.5a4.5 4.5 0 0 0-6.6-.4l-2.6 2.6a4.5 4.5 0 0 0 6.4 6.4l1.4-1.4"/>',
        undo: '<path d="M8.5 13.5 4.5 9.5l4-4"/><path d="M4.5 9.5h10a5 5 0 0 1 0 10H11"/>',
        redo: '<path d="m15.5 13.5 4-4-4-4"/><path d="M19.5 9.5h-10a5 5 0 0 0 0 10H13"/>',
        tack: '<path d="M12 16.5v4.5"/><path d="M9 4.5h6M10 4.5v5.2l-2.7 2.4a1.4 1.4 0 0 0-.5 1V14a.5.5 0 0 0 .5.5h11.4a.5.5 0 0 0 .5-.5v-.9a1.4 1.4 0 0 0-.5-1L14 9.7V4.5"/>',
        trash: '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 11.6a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7"/>',
        copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6.2A1.7 1.7 0 0 0 13.8 4.5H6.2A1.7 1.7 0 0 0 4.5 6.2v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3"/>',
        book: '<path d="M5.5 18V6.5a2 2 0 0 1 2-2h11v12h-11a2 2 0 0 0-2 2 1.5 1.5 0 0 0 1.5 1.5h11.5"/><path d="M9.5 8.5h5"/>',
        notes: '<rect x="4.5" y="4.5" width="15" height="15" rx="3"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4"/>',
        grip: '<path d="M9 6.5h.01M15 6.5h.01M9 12h.01M15 12h.01M9 17.5h.01M15 17.5h.01" stroke-width="2.6"/>',
        quote: '<path d="M6 17.5V12h4v5.5zM6 12c0-3 1.3-4.8 4-5.5M14 17.5V12h4v5.5zM14 12c0-3 1.3-4.8 4-5.5"/>',
        align: '<path d="M4.5 6h15M4.5 12h10M4.5 18h12.5"/>',
        indent: '<path d="M4.5 6h15M11 12h8.5M4.5 18h15"/><path d="m4.5 9.5 3 2.5-3 2.5"/>',
        code: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>',
        clear: '<path d="M6 5h12M12 5l-3.5 14M5 19h7M15 14l5 5M20 14l-5 5"/>',
        type: '<path d="M5 7.5V5h14v2.5M12 5v14M9 19h6"/>',
        kebab: '<circle cx="12" cy="6" r="1.25" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="12" cy="18" r="1.25" fill="currentColor" stroke="none"/>',
        x: '<path d="M7 7l10 10M17 7 7 17"/>',
        back: '<path d="m14 7-5 5 5 5"/>',
        panel: '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M9.5 5v14"/>',
        board: '<rect x="4.5" y="4.5" width="6.5" height="6.5" rx="1.8"/><rect x="13" y="4.5" width="6.5" height="6.5" rx="1.8"/><rect x="4.5" y="13" width="6.5" height="6.5" rx="1.8"/><rect x="13" y="13" width="6.5" height="6.5" rx="1.8"/>',
        export: '<path d="M12 15V4.5M8 8l4-4 4 4"/><path d="M5 13.5V18a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18v-4.5"/>',
        file: '<path d="M6.5 4.5h7l4 4v9.5a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 18V6a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M13.5 4.5V9h4M8.5 13h7M8.5 16h5"/>',
        chev: '<path d="m10 7 5 5-5 5"/>',
        palette: '<circle cx="12" cy="12" r="8"/><circle cx="9" cy="9.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="8.5" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="13" r="1" fill="currentColor" stroke="none"/><path d="M12 20a2 2 0 0 1 0-4 2 2 0 0 0 2-2"/>',
    };
    const icon = (name, size = 18) =>
        EXTRA[name] ? `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${EXTRA[name]}</svg>` : kitIcon(name, size);

    const PAGES = [
        ["home", "Home"],
        ["clock", "Clock"],
        ["partly", "Weather"],
        ["music", "Music"],
        ["finance", "Finance"],
        ["system", "System"],
        ["note", "Notes"],
    ];
    // The 880 island has room for every page, so Notes gets its own tab and nothing hides behind More.
    const head = (pose = "neutral", gaze = { gazeY: 0.7 }) =>
        Shell.corners("Notes", PAGES, PAGES.length) + `<div class="n-top"><div data-spec="Wisp · {h}px">${wisp(pose, 64, gaze)}</div></div>`;

    // Inks are the sticky colours: plain colour words, the only hues on the page besides the eyes' accent.
    const INKS = [
        ["yellow", "Yellow"],
        ["orange", "Orange"],
        ["pink", "Pink"],
        ["green", "Green"],
        ["blue", "Blue"],
    ];
    const inkVar = (k) => (k ? `var(--note-${k})` : "var(--ink-muted)");

    // One plausible notebook: a developer in Toronto, two weeks of everyday notes.
    const NOTES = [
        {
            id: "plan",
            title: "Wisp 1.2 plan",
            ink: "blue",
            pinned: true,
            book: "Work",
            when: "2 min ago",
            words: 64,
            preview: "Ship notes before the holidays. Keep it small and calm: one page, autosave, nothing to configure.",
            body: [
                ["p", "Ship notes before the holidays. Keep it <b>small and calm</b>: one page, autosave, nothing to configure."],
                ["h2", "This week"],
                ["todo", [["Pick a wireframe direction", 1], ["Write the 1.2.0 plan", 0], ["Cache notes on disk, beside settings", 0]]],
                ["h2", "Open questions"],
                ["ul", ["How much formatting before it starts to feel like Word", "<mark>Does a pinned note belong in Peek?</mark>"]],
            ],
        },
        {
            id: "groceries",
            title: "Groceries",
            ink: "green",
            pinned: true,
            book: "Home",
            when: "9:14 am",
            words: 12,
            todo: [["Oat milk", 0], ["Eggs", 0], ["Spinach", 1], ["Coffee beans", 1], ["Basmati rice", 0], ["Lemons", 0]],
            preview: "Oat milk, eggs, basmati rice, lemons",
        },
        { id: "landlord", title: "Call with landlord", ink: "orange", book: "Home", when: "Yesterday", preview: "Thursday at 4 pm. Ask about the bedroom radiator and when the lease renews." },
        { id: "gifts", title: "Gift ideas", ink: "pink", book: "Personal", when: "Mon", preview: "Mom: the linen apron from the market, good olive oil. Sam: a film camera strap." },
        { id: "quotes", title: "Lines worth keeping", ink: "yellow", book: "Personal", when: "Nov 28", preview: "“Slow is smooth, smooth is fast.” From the climbing gym chalkboard." },
        { id: "standup", title: "Standup, Dec 1", ink: "blue", book: "Work", when: "Dec 1", preview: "Finance search shipped. Next: notes wireframes, then the GPU temperature fix." },
        { id: "pasta", title: "Lemon pasta", ink: null, book: "Home", when: "Nov 24", preview: "Zest two lemons, 60 g parmesan, a ladle of pasta water. Toss off the heat." },
        { id: "wifi", title: "Guest Wi-Fi", ink: null, book: "Home", when: "Nov 19", preview: "Network is Maple-Guest. The password is on the fridge card." },
    ];
    const BOOKS = [
        ["Work", 2],
        ["Home", 4],
        ["Personal", 2],
    ];
    const byId = (id) => NOTES.find((n) => n.id === id);

    const box = (done) => `<span class="cb${done ? " on" : ""}" role="checkbox" aria-checked="${!!done}">${done ? icon("check", 12) : ""}</span>`;
    const todo = (items) => `<ul class="todo">${items.map(([t, d]) => `<li class="${d ? "done" : ""}">${box(d)}<span>${t}</span></li>`).join("")}</ul>`;
    // The rich document: what the editor holds once formatted. `sel` wraps a phrase in a live text selection.
    function doc(n, { sel, caret } = {}) {
        const blocks = n.body || (n.todo ? [["todo", n.todo]] : [["p", n.preview]]);
        return blocks
            .map(([t, v]) => {
                if (t === "todo") return todo(v);
                if (t === "ul") return `<ul class="bul">${v.map((x) => `<li>${x}</li>`).join("")}</ul>`;
                if (t === "h2") return `<h2>${v}</h2>`;
                let html = v;
                if (sel && html.includes(sel)) html = html.replace(sel, `<span class="sel">${sel}</span>`);
                if (caret && html.includes(caret)) html = html.replace(caret, `${caret}<i class="caret"></i>`);
                return `<p>${html}</p>`;
            })
            .join("");
    }

    // A tool: ghost square that shows its state; `on` marks formatting under the caret.
    const tool = (i, label, on = false, keys = "") =>
        `<span class="tool${on ? " on" : ""}" role="button" aria-label="${label}${keys ? ` (${keys})` : ""}" aria-pressed="${on}">${icon(i, 17)}</span>`;
    const sep = `<span class="tsep" aria-hidden="true"></span>`;
    const styleBtn = (style = "Body", open = false) =>
        `<span class="style-btn${open ? " open" : ""}" role="button" aria-haspopup="menu" aria-expanded="${open}" data-spec="Text style · menu">${style}${icon("down", 14)}</span>`;
    // The Word-style bar: style · emphasis · highlight · lists · link, then everything rarer behind More.
    function toolbar({ on = [], style = "Body", open = false, more = true, undo = false } = {}) {
        const is = (k) => on.includes(k);
        return `<div class="fmt" role="toolbar" aria-label="Formatting" data-spec="Format bar · {w}">${styleBtn(style, open)}${sep}
            ${tool("bold", "Bold", is("bold"), "Ctrl+B")}${tool("italic", "Italic", is("italic"), "Ctrl+I")}${tool("underline", "Underline", is("underline"), "Ctrl+U")}${tool("strike", "Strikethrough", is("strike"))}${sep}
            ${tool("highlight", "Highlight", is("highlight"))}${sep}
            ${tool("list", "Bulleted list", is("list"))}${tool("olist", "Numbered list", is("olist"))}${tool("todo", "Checklist", is("todo"), "Ctrl+Shift+C")}${sep}
            ${tool("link", "Link", is("link"), "Ctrl+K")}${more ? tool("more", "More formatting") : ""}${undo ? sep + tool("undo", "Undo", false, "Ctrl+Z") + tool("redo", "Redo", false, "Ctrl+Y") : ""}</div>`;
    }

    // The style menu previews each style in its own type; shortcuts sit right as keycaps.
    const STYLES = [
        ["Title", "s-title", "Ctrl Alt 1"],
        ["Heading", "s-h", "Ctrl Alt 2"],
        ["Body", "s-body", "Ctrl Alt 0"],
        ["Quote", "s-quote", ""],
        ["Code", "s-code", ""],
    ];
    const styleMenu = (on = "Body", style = "") =>
        `<div class="menu float smenu" role="menu" style="${style}" data-spec="Styles · previewed in their own type">${STYLES.map(
            ([l, c, k]) => `<div class="row${l === on ? " on" : ""}" role="menuitemradio" aria-checked="${l === on}"><span class="${c}">${l}</span>${k ? `<kbd>${k}</kbd>` : "<span></span>"}<span class="check">${l === on ? icon("check", 15) : ""}</span></div>`,
        ).join("")}</div>`;
    const moreMenu = (style = "") =>
        `<div class="menu float" role="menu" style="${style}" data-spec="More · the rarer tools">${[
            ["quote", "Quote"],
            ["code", "Inline code"],
            ["indent", "Indent"],
            ["align", "Align"],
            ["clear", "Clear formatting"],
        ]
            .map(([i, l]) => `<div class="row" role="menuitem">${icon(i, 16)}<span>${l}</span></div>`)
            .join("")}</div>`;

    // Autosave is the trust line: it always says where the words are, never asks to save.
    const saved = (state = "saved", spec = true) =>
        `<span class="saved ${state}"${spec ? ' data-spec="Autosave · says where the words are"' : ""} role="status">${
            state === "saving" ? `<i class="pulse"></i>Saving` : state === "failed" ? `<i class="ring"></i>Couldn't save · retrying` : `${icon("check", 14)}Saved`
        }</span>`;

    const search = (q = "", ph = "Search notes", w = "") =>
        `<span class="n-search${q ? " filled" : ""}" role="searchbox" style="${w}" data-spec="Search · the one Search field">${icon("search", 15)}<span class="${q ? "q" : "ph"}">${q || ph}</span>${q ? `<span class="clr" aria-label="Clear">${icon("x", 13)}</span>` : `<kbd>Ctrl F</kbd>`}</span>`;
    const dot = (k, size = 8) => `<span class="ink-dot" style="--c:${inkVar(k)};width:${size}px;height:${size}px" aria-label="${k ? `${k} ink` : "No ink"}"></span>`;
    // Highlights the query inside a string, case-insensitively, for search results.
    const mark = (s, q) => (q ? s.replace(new RegExp(`(${q})`, "ig"), "<mark>$1</mark>") : s);

    window.Notes = { icon, head, INKS, inkVar, NOTES, BOOKS, byId, doc, todo, box, toolbar, tool, styleMenu, moreMenu, saved, search, dot, mark };
})();

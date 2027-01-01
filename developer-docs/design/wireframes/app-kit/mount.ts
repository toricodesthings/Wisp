// Mounts the real island and drives it from the query string:
// An option that needs UI the app lacks passes its own `app`, built from real app components.
// ?page=<shelf id> (opens on that page) ?open=0 (stay at rest) ?still ?bare (no caption); ?scene is the app's own.
import { mount as render, type Component } from "svelte";
import App from "../../../../apps/desktop/src/App.svelte";
import "../../../../apps/desktop/src/app.css";

type Option = { name: string; caption: string; options?: string[]; app?: Component };

async function find(selector: string): Promise<HTMLElement | null> {
    for (let tries = 0; tries < 100; tries++) {
        const el = document.querySelector<HTMLElement>(selector);
        if (el) return el;
        await new Promise((done) => setTimeout(done, 50));
    }
    console.warn(`app-kit: nothing matches ${selector}`);
    return null;
}

function siblings(options: string[]) {
    addEventListener("keydown", (e) => {
        if (e.defaultPrevented) return;
        if (e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable]")) return;
        const here = options.findIndex((o) => location.pathname.includes(`/${o}/`));
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        const to = step ? options[(here + step + options.length) % options.length] : options[Number(e.key) - 1];
        if (to && here >= 0) location.pathname = location.pathname.replace(`/${options[here]}/`, `/${to}/`);
    });
}

export async function mount({ name, caption, options = [], app = App }: Option) {
    const query = new URLSearchParams(location.search);
    document.documentElement.dataset.preview = "";
    if (query.has("still")) document.documentElement.dataset.still = "";
    render(app, { target: document.getElementById("app")! });
    siblings(options);

    if (!query.has("bare")) {
        const note = document.createElement("aside");
        note.className = "wf-caption";
        note.append(Object.assign(document.createElement("b"), { textContent: name }));
        note.append(Object.assign(document.createElement("p"), { textContent: caption }));
        document.body.append(note);
    }

    if (app !== App || query.get("open") === "0") return;
    (await find('button[aria-label="Open Wisp"]'))?.click();
    const page = query.get("page");
    if (page) (await find(`[data-page-tab="${CSS.escape(page)}"]`))?.click();
}

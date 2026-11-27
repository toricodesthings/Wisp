export type Mark = { x: number; w: number };

// Pages remount their controls, so the mark starts where it last rested and slides on from there.
const resting = new Map<string, Mark>();

export class Glide<T extends string> {
    mark = $state<Mark | null>(null);
    on = $state(false);
    #els = new Map<T, HTMLElement>();
    #active: () => T | undefined;
    #key: () => string;

    constructor(key: () => string, active: () => T | undefined) {
        this.#key = key;
        this.#active = active;
        const last = resting.get(key());
        if (last) {
            this.mark = last;
            this.on = true;
        }
    }

    measure = () => {
        const id = this.#active();
        const el = id && this.#els.get(id);
        const mark = el ? { x: el.offsetLeft, w: el.offsetWidth } : null;
        this.mark = mark;
        if (mark) resting.set(this.#key(), mark);
    };

    // Attach to the container: re-measures whenever the active id changes.
    attach = () => this.measure();

    track = (id: T) => (el: HTMLElement) => {
        this.#els.set(id, el);
        this.measure();
        const observer = new ResizeObserver(this.measure);
        observer.observe(el);
        requestAnimationFrame(() => (this.on = true));
        return () => {
            observer.disconnect();
            this.#els.delete(id);
        };
    };
}

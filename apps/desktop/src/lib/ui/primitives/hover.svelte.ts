export type Plate = { x: number; y: number; w: number; h: number };

// One hover plate per group: it fades in under the first item the pointer enters, then slides between siblings.
export class HoverPlate {
    plate = $state<Plate>({ x: 0, y: 0, w: 0, h: 0 });
    show = $state(false);
    glide = $state(false);

    enter = (e: PointerEvent) => {
        const el = e.currentTarget as HTMLElement;
        const fresh = !this.show;
        this.plate = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
        this.show = true;
        if (!fresh) return;
        this.glide = false;
        requestAnimationFrame(() => (this.glide = this.show));
    };

    leave = () => {
        this.show = false;
        this.glide = false;
    };
}

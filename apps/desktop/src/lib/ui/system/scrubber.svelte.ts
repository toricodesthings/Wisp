import { scrubAt } from "../../modules/system.ts";

/** Tracks which sample of a chart the pointer is over; spread `on` onto its `<svg>`. */
export class Scrubber {
    at = $state<number | null>(null);
    on: {
        onpointermove: (e: PointerEvent & { currentTarget: SVGSVGElement }) => void;
        onpointerleave: () => void;
    };

    constructor(left: number, width: number, count: () => number) {
        this.on = {
            onpointermove: (e) => (this.at = scrubAt(e, e.currentTarget, left, width, count())),
            onpointerleave: () => (this.at = null),
        };
    }
}

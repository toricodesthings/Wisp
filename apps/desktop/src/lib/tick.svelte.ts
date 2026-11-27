import { createSubscriber } from "svelte/reactivity";

function createClock(precision: "minute" | "second") {
    let current = new Date();
    const step = precision === "second" ? 1000 : 60_000;
    const subscribe = createSubscriber((update) => {
        let timer = 0;
        const schedule = () => {
            const d = Date.now();
            const delay = step - (d % step);
            timer = window.setTimeout(() => {
                current = new Date();
                update();
                schedule();
            }, delay);
        };
        current = new Date();
        schedule();
        return () => clearTimeout(timer);
    });
    return () => {
        subscribe();
        return current;
    };
}

const byMinute = createClock("minute");
const bySecond = createClock("second");

export function now(precision: "minute" | "second"): Date {
    return precision === "second" ? bySecond() : byMinute();
}

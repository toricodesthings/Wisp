import type { Layout, ModuleId } from "../settings.ts";

export type Island = "rest" | "peek" | "glance" | "open";
export type IslandEvent = "hover" | "leave" | "toggle" | "glance" | "glanceEnd" | "close";

export function next(state: Island, event: IslandEvent): Island {
    switch (event) {
        case "hover":
            return state === "rest" ? "peek" : state;
        case "leave":
            return state === "peek" ? "rest" : state;
        case "toggle":
            return state === "open" ? "rest" : "open";
        case "glance":
            return state === "rest" ? "glance" : state;
        case "glanceEnd":
            return state === "glance" ? "rest" : state;
        case "close":
            return "rest";
    }
}

// Only a live seconds readout (or the weather loading look) needs a one-second clock; everything else reads minutes.
export const needsSecond = (a: {
    timerRunning: boolean;
    pomodoroRunning: boolean;
    stopwatchRunning: boolean;
    weatherLoading: boolean;
}) => a.timerRunning || a.pomodoroRunning || a.stopwatchRunning || a.weatherLoading;

export type TabId = "home" | ModuleId;
export type Page = TabId | "settings";

const VERTICAL_PAGES = new Set<ModuleId>(["clock"]);

export function shownModules(
    order: readonly ModuleId[],
    off: readonly ModuleId[],
    hasWeather: boolean,
    layout: Layout,
): ModuleId[] {
    return order.filter(
        (id) =>
            !off.includes(id) && (id !== "weather" || hasWeather) && (layout === "horizon" || VERTICAL_PAGES.has(id)),
    );
}

export function splitNav(shown: readonly ModuleId[], slots: number): { bar: ModuleId[]; more: ModuleId[] } {
    if (shown.length <= slots) return { bar: [...shown], more: [] };
    return { bar: shown.slice(0, slots - 1), more: shown.slice(slots - 1) };
}

export function keyPages(shown: readonly ModuleId[]): TabId[] {
    return ["home", ...shown];
}

export function wispAction(state: Island, page: Page): "home" | "toggle" {
    return state === "open" && page !== "home" ? "home" : "toggle";
}

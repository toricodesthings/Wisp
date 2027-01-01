import type { Layout, ModuleId } from "../settings.ts";

export type Island = "rest" | "peek" | "glance" | "open";
export type IslandEvent = "hover" | "leave" | "toggle" | "glance" | "glanceEnd" | "close";

const MOVES: Record<Exclude<IslandEvent, "toggle" | "close">, [from: Island[], to: Island]> = {
    hover: [["rest"], "peek"],
    leave: [["peek"], "rest"],
    glance: [["rest", "peek"], "glance"],
    glanceEnd: [["glance"], "rest"],
};

export function next(state: Island, event: IslandEvent): Island {
    if (event === "close") return "rest";
    if (event === "toggle") return state === "open" ? "rest" : "open";
    const [from, to] = MOVES[event];
    return from.includes(state) ? to : state;
}

export const needsSecond = (a: {
    timerRunning: boolean;
    pomodoroRunning: boolean;
    stopwatchRunning: boolean;
    weatherLoading: boolean;
}) => a.timerRunning || a.pomodoroRunning || a.stopwatchRunning || a.weatherLoading;

export type TabId = "home" | ModuleId;
export type Sheet = "notifications" | "settings" | "profile";
export type Page = TabId | Sheet;

/** A sheet lies over the page it was opened from and returns there. */
export const isSheet = (page: Page): page is Sheet =>
    page === "notifications" || page === "settings" || page === "profile";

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

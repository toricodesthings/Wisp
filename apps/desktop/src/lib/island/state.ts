import type { Layout } from "../settings.ts";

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

export type TabId = "home" | "clock" | "weather" | "music" | "finance";

export function pagesFor(hasWeather: boolean, layout: Layout): TabId[] {
    if (layout !== "horizon") return ["home", "clock"];
    return hasWeather ? ["home", "clock", "weather", "music", "finance"] : ["home", "clock", "music", "finance"];
}

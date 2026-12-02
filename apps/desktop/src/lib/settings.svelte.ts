import { DEFAULTS, SETTINGS_KEY, parse, type Settings } from "./settings.ts";

function load(): Settings {
    try {
        return parse(typeof localStorage === "undefined" ? null : localStorage.getItem(SETTINGS_KEY));
    } catch {
        return { ...DEFAULTS };
    }
}

export const settings = $state<Settings>(load());

// Settings are mutated in place from many places, so persistence follows the store, not one setter.
$effect.root(() => {
    $effect(() => {
        const snapshot = JSON.stringify(settings);
        try {
            if (typeof localStorage !== "undefined") localStorage.setItem(SETTINGS_KEY, snapshot);
        } catch {
            // Storage may be unavailable in restricted contexts.
        }
    });
});

export function reset(): () => void {
    const previous: Settings = {
        ...settings,
        place: settings.place ? { ...settings.place } : null,
        face: { ...settings.face },
    };
    Object.assign(settings, {
        ...DEFAULTS,
        pageOrder: [...DEFAULTS.pageOrder],
        pagesOff: [],
        face: {},
        lastSpeedTest: previous.lastSpeedTest,
    });
    return () => Object.assign(settings, previous);
}

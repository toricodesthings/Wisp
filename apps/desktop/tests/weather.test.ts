import { test } from "node:test";
import assert from "node:assert/strict";
import { describe, forecastUrl, isStale, sun, toUnit, unitFor } from "../src/lib/modules/weather.ts";

test("unitFor picks the unit by locale and forecastUrl rounds coordinates, always in Celsius", () => {
    assert.equal(unitFor("en-US"), "fahrenheit");
    assert.equal(unitFor("en-CA"), "celsius");
    assert.equal(unitFor("fr-FR"), "celsius");

    const url = forecastUrl(43.6532, -79.3832);
    assert.ok(url.includes("latitude=43.65"));
    assert.ok(url.includes("longitude=-79.38"));
    assert.ok(!url.includes("temperature_unit"));
    assert.equal(toUnit(-5, "fahrenheit"), 23);
    assert.equal(toUnit(-5, "celsius"), -5);
});

test("describe splits condition from clears-by, rain-from and daily high, and warms with the sky", () => {
    const now = new Date("2026-11-26T14:00:00");
    const clears = describe(
        { temperature_2m: 8, weather_code: 61 },
        {
            time: ["2026-11-26T15:00:00", "2026-11-26T16:00:00"],
            weather_code: [61, 1],
            precipitation_probability: [80, 10],
        },
        10,
        now,
        "en-US",
    );
    assert.equal(clears.icon, "rain");
    assert.equal(clears.label, "Light rain");
    assert.equal(clears.detail, "Clears by 4 pm");
    assert.ok(clears.warmth < 50);

    const rainFrom = describe(
        { temperature_2m: 12, weather_code: 0 },
        {
            time: ["2026-11-26T15:00:00", "2026-11-26T17:00:00"],
            weather_code: [0, 61],
            precipitation_probability: [10, 75],
        },
        15,
        now,
        "en-US",
    );
    assert.equal(rainFrom.detail, "Rain from 5 pm");

    const dry = describe(
        { temperature_2m: 12, weather_code: 0 },
        {
            time: ["2026-11-26T15:00:00"],
            weather_code: [0],
            precipitation_probability: [5],
        },
        15.4,
        now,
        "en-US",
    );
    assert.equal(dry.detail, "High 15°");
    assert.ok(dry.warmth > clears.warmth);
});

test("isStale triggers at 90 minutes", () => {
    assert.equal(isStale(0, 89 * 60_000), false);
    assert.equal(isStale(0, 90 * 60_000), true);
});

test("sun formats sunrise and sunset before and after sunset", () => {
    const daily = {
        sunrise: ["2026-11-26T07:21:00"],
        sunset: ["2026-11-26T16:38:00"],
        daylight_duration: [9 * 3600 + 17 * 60],
        temperature_2m_max: [10],
    };
    const before = sun(daily, new Date("2026-11-26T14:32:00"), "en-US")!;
    assert.equal(before.sunrise.main, "7:21");
    assert.equal(before.sunrise.suffix, "am");
    assert.equal(before.sunrise.line, "Sunrise · 9 h 17 min of light");
    assert.equal(before.sunset.main, "4:38");
    assert.equal(before.sunset.line, "Sunset · in 2 h 6 min");

    const after = sun(daily, new Date("2026-11-26T18:44:00"), "en-US")!;
    assert.equal(after.sunset.line, "Sunset · 2 h 6 min ago");
});

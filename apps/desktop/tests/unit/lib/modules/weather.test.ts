import { test } from "node:test";
import assert from "node:assert/strict";
import {
    compass,
    describe,
    forecastUrl,
    hourLabel,
    hours,
    isStale,
    lean,
    nextChange,
    placeKey,
    precipWord,
    summary,
    sun,
    toUnit,
    unitFor,
    week,
    windSpeed,
    wmo,
    skyGlyph,
    type WeatherData,
} from "../../../../src/lib/modules/weather.ts";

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
        { weather_code: 61 },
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
        { weather_code: 0 },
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
        { weather_code: 0 },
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

    assert.equal(hourLabel("2026-11-26T16:00:00", "en-US", "24h"), "16:00");
    assert.equal(hourLabel("2026-11-26T16:00:00", "en-GB", "12h"), "4 pm");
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
    };
    const before = sun(daily, new Date("2026-11-26T14:32:00"), "en-US")!;
    assert.equal(before.sunrise.main, "7:21");
    assert.equal(before.sunrise.suffix, "am");
    assert.equal(before.sunrise.line, "9 h 17 min of daylight");
    assert.equal(before.sunset.main, "4:38");
    assert.equal(before.sunset.line, "Sunset · in 2 h 6 min");

    const after = sun(daily, new Date("2026-11-26T18:44:00"), "en-US")!;
    assert.equal(after.sunset.line, "Sunset · 2 h 6 min ago");
});

test("forecastUrl asks for the sky, wind and a week", () => {
    const url = new URL(forecastUrl(43.65, -79.38));
    assert.equal(url.searchParams.get("forecast_days"), "7");
    assert.equal(
        url.searchParams.get("current"),
        "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m",
    );
    assert.ok(url.searchParams.get("hourly")!.includes("temperature_2m"));
    assert.ok(url.searchParams.get("daily")!.includes("precipitation_probability_max"));
});

test("wmo names ice and snow correctly and picks the backdrop", () => {
    assert.equal(wmo(56).label, "Freezing drizzle");
    assert.equal(wmo(66).label, "Freezing rain");
    assert.equal(wmo(66).sky?.kind, "freezing");
    assert.equal(wmo(71).phase, "snow");
    assert.equal(wmo(71).glyph, "snow");
    assert.equal(wmo(45).sky?.kind, "fog");
    assert.equal(wmo(1).sky, null);
});

test("compass and lean follow the wind", () => {
    assert.equal(compass(270), "west");
    assert.equal(compass(350), "north");
    assert.ok(Math.abs(lean(14, 270) + 8.4) < 1e-9);
    assert.equal(lean(40, 90), 16);
});

test("wind speed follows the temperature unit", () => {
    assert.deepEqual(windSpeed(10, "celsius"), { speed: 10, unit: "km/h" });
    const mph = windSpeed(16.09344, "fahrenheit");
    assert.equal(mph.unit, "mph");
    assert.ok(Math.abs(mph.speed - 10) < 1e-3);
});

const pad = (n: number) => String(n).padStart(2, "0");
function forecast(code: (i: number) => number, prob: (i: number) => number): WeatherData {
    const time = Array.from({ length: 168 }, (_, i) => {
        const day = 27 + Math.floor(i / 24);
        return day > 30 ? `2026-12-${pad(day - 30)}T${pad(i % 24)}:00` : `2026-11-${pad(day)}T${pad(i % 24)}:00`;
    });
    const dayStr = (d: number, hh: string) => time[d * 24].slice(0, 11) + hh;
    return {
        current: {
            temperature_2m: 8,
            apparent_temperature: 5,
            weather_code: code(14),
            wind_speed_10m: 14,
            wind_direction_10m: 270,
        },
        hourly: {
            time,
            temperature_2m: time.map((_, i) => 10 - (i % 24) / 4),
            weather_code: time.map((_, i) => code(i)),
            precipitation_probability: time.map((_, i) => prob(i)),
        },
        daily: {
            sunrise: Array.from({ length: 7 }, (_, d) => dayStr(d, "07:12")),
            sunset: Array.from({ length: 7 }, (_, d) => dayStr(d, "16:44")),
            daylight_duration: Array(7).fill(34000),
            weather_code: Array.from({ length: 7 }, (_, d) => (d === 3 ? 73 : 0)),
            temperature_2m_max: [9, 6, 4, 1, 3, 7, 10],
            temperature_2m_min: [2, -1, -3, -4, -2, 1, 4],
            precipitation_probability_max: [80, 10, 0, 70, 20, 10, 60],
        },
    };
}

test("hours starts at the current hour and a picked day starts at its midnight", () => {
    const data = forecast(
        () => 0,
        () => 0,
    );
    const now = new Date("2026-11-27T14:32:00");
    const today = hours(data, now);
    assert.equal(today.length, 24);
    assert.equal(today[0].time, "2026-11-27T14:00");
    assert.equal(hours(data, now, 1)[0].time, "2026-11-28T00:00");
    assert.equal(hours(data, now, 6).at(-1)?.time, "2026-12-03T23:00");
    assert.equal(today[0].night, false);
    assert.equal(today[4].night, true);
    assert.equal(today[17].sunrise, true);
});

test("week lists seven days with their range and what falls", () => {
    const days = week(
        forecast(
            () => 0,
            () => 0,
        ),
    );
    assert.equal(days.length, 7);
    assert.equal(days[3].high, 1);
    assert.equal(days[3].low, -4);
    assert.equal(days[3].phase, "snow");
    assert.equal(days[0].phase, null);
});

test("nextChange says clears, from or sunset", () => {
    const now = new Date("2026-11-27T14:32:00");
    const raining = forecast(
        (i) => (i < 16 ? 61 : 0),
        (i) => (i < 16 ? 80 : 0),
    );
    assert.deepEqual(nextChange(raining, now), { kind: "clears", phase: "rain", time: "2026-11-27T16:00" });

    const coming = forecast(
        (i) => (i === 17 ? 73 : 0),
        (i) => (i === 17 ? 80 : 0),
    );
    assert.deepEqual(nextChange(coming, now), { kind: "from", phase: "snow", time: "2026-11-27T17:00" });

    const dry = nextChange(
        forecast(
            () => 0,
            () => 0,
        ),
        now,
    );
    assert.equal(dry.kind, "sunset");
    assert.equal(new Date(dry.time).getTime(), new Date("2026-11-27T16:44").getTime());
});

test("summary reads the window aloud", () => {
    const data = forecast(
        (i) => (i < 16 ? 61 : 0),
        (i) => (i < 16 ? 80 : 0),
    );
    const text = summary(hours(data, new Date("2026-11-27T14:32:00")), Math.round, "en-US");
    assert.equal(text, "Next 24 hours: 7° now, low 4° at 11 pm, rain 80% now, clearing by 4 pm");
    const day = summary(hours(data, new Date("2026-11-27T14:32:00"), 1), Math.round, "en-US", undefined, "Saturday");
    assert.equal(day, "Saturday: 10° at 12 am, low 4° at 11 pm");
});

test("placeKey names a place to two decimals, or auto", () => {
    assert.equal(placeKey(null), "auto");
    assert.equal(placeKey({ lat: 43.6532, lon: -79.3832 }), "43.65,-79.38");
});

test("wmo, precipWord, toUnit, hourLabel, and describe cover all precipitation and fallback codes", () => {
    const codes = [0, 1, 3, 45, 51, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 95, 10];
    for (const c of codes) {
        assert.ok(wmo(c).label.length > 0);
        assert.ok(precipWord(c).length > 0);
    }
    assert.equal(wmo(95).label, "Thunderstorm");
    assert.equal(wmo(10).label, "Cloudy");
    assert.equal(precipWord(56), "freezing drizzle");
    assert.equal(precipWord(66), "freezing rain");
    assert.equal(precipWord(53), "drizzle");
    assert.equal(precipWord(73), "snow");
    assert.equal(precipWord(63), "rain");

    assert.equal(toUnit(0, "celsius"), 0);
    assert.equal(toUnit(0, "fahrenheit"), 32);
    assert.equal(hourLabel("2026-06-15T14:00:00", "en-GB", "24h"), "14:00");

    const noDetail = describe(
        { weather_code: 0 },
        { time: [], weather_code: [], precipitation_probability: [] },
        undefined,
        new Date("2026-06-15T12:00:00"),
    );
    assert.equal(noDetail.detail, "");
});

test("sun, nextChange, summary, and placeKey handle fallback and dry-day branches", () => {
    assert.equal(placeKey(null), "auto");
    assert.equal(placeKey({ name: "Toronto", lat: 43.653, lon: -79.383 }), "43.65,-79.38");
    const dry: WeatherData = {
        current: {
            temperature_2m: 20,
            apparent_temperature: 20,
            weather_code: 0,
            wind_speed_10m: 5,
            wind_direction_10m: 0,
        },
        hourly: {
            time: Array.from({ length: 24 }, (_, i) => `2026-06-15T${String(i).padStart(2, "0")}:00`),
            temperature_2m: Array.from({ length: 24 }, () => 20),
            weather_code: Array.from({ length: 24 }, () => 0),
            precipitation_probability: Array.from({ length: 24 }, () => 0),
        },
        daily: {
            sunrise: ["2026-06-15T05:30"],
            sunset: ["2026-06-15T21:00"],
            daylight_duration: [55_800],
            weather_code: [0],
            temperature_2m_max: [24],
            temperature_2m_min: [14],
            precipitation_probability_max: [0],
        },
    };
    const now = new Date("2026-06-15T12:00:00");
    assert.ok(nextChange(dry, now, "en-US", "12h"));
    assert.ok(summary(hours(dry, now), (c) => `${c}°`).length > 0);
    assert.equal(
        summary([], (c) => `${c}°`),
        "",
    );
    assert.ok(sun(dry.daily, now, "en-US", "12h"));
});

test("no sun after dark", () => {
    const data = {
        current: { weather_code: 0 },
        daily: { sunrise: ["2026-11-26T07:00"], sunset: ["2026-11-26T17:00"] },
    } as unknown as WeatherData;
    const at = (time: string, code = 0) =>
        skyGlyph({ ...data, current: { ...data.current, weather_code: code } }, new Date(`2026-11-26T${time}`));
    assert.equal(at("12:00"), "sun");
    assert.equal(at("06:00"), "moon");
    assert.equal(at("21:51"), "moon");
    assert.equal(at("21:51", 2), "cloud");
    assert.equal(at("21:51", 61), "rain");
});

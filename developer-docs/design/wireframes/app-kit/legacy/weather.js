// Sample Open-Meteo forecast for the weather drafts: Toronto, Friday 27 November, 2:32 pm, light rain clearing.
// Every value maps to a field the expanded request returns (see the spec legend in each draft).
(function () {
    const now = { temp: 8, feels: 5, code: "rain", label: "Light rain", wind: 14, windDir: "W", humidity: 86, clears: ["4", "pm"] };
    const today = { high: 9, low: 2, rain: 80, uv: 1, sunrise: "7:12 am", sunset: "4:44 pm" };
    // [label, icon, °C, rain %]; "sunset" rows are the moment itself, not an hour.
    const hours = [
        ["Now", "rain", 8, 80],
        ["3 pm", "rain", 8, 60],
        ["4 pm", "cloud", 7, 30],
        ["4:44", "sunset", null, null],
        ["5 pm", "cloud", 6, 10],
        ["6 pm", "cloud", 5, 0],
        ["7 pm", "moon", 4, 0],
        ["8 pm", "moon", 4, 0],
        ["9 pm", "moon", 3, 0],
    ];
    // 24 hourly temps from 2 pm for the chart, with rain chance.
    const curve = [8, 8, 7, 6, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1, 0, 0, 0, 1, 2, 3, 4, 5, 6];
    const curveRain = [80, 60, 30, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 10, 10];
    // [day, icon, high, low, rain %, words]
    const days = [
        ["Today", "rain", 9, 2, 80, "Light rain"],
        ["Sat", "partly", 6, -1, 10, "Mostly clear"],
        ["Sun", "sun", 4, -3, 0, "Clear"],
        ["Mon", "snow", 1, -4, 70, "Snow"],
        ["Tue", "cloud", 3, -2, 20, "Cloudy"],
        ["Wed", "partly", 7, 1, 10, "Mostly clear"],
        ["Thu", "rain", 10, 4, 60, "Rain"],
    ];
    const fields = [
        ["current", "temperature_2m, apparent_temperature, weather_code, wind_speed_10m, wind_direction_10m, relative_humidity_2m"],
        ["hourly", "temperature_2m, weather_code, precipitation_probability"],
        ["daily", "weather_code, temperature_2m_max/min, precipitation_probability_max, sunrise, sunset"],
        ["range", "forecast_days 7 (was 2) · one request, same 30 min refresh"],
    ];
    // Skyline round 2: the raw 24 h from 2 pm at Open-Meteo's 0.1 °C, rounded only where a label shows it.
    const temps = [8.2, 7.9, 7.1, 6.3, 5.6, 4.9, 4.4, 3.9, 3.4, 3.0, 2.6, 2.2, 1.9, 1.5, 1.2, 0.9, 0.7, 0.6, 1.0, 1.9, 3.1, 4.3, 5.3, 6.1];
    const rain = [80, 62, 24, 8, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 6, 10, 12, 10];
    const codes = temps.map((_, i) => (i < 2 ? "rain" : i < 5 ? "cloud" : i < 17 ? "moon" : i < 20 ? "partly" : "sun"));
    window.Sample = { now, today, hours, curve, curveRain, days, fields, temps, rain, codes };
})();

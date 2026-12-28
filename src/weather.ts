// Current weather and sun times from Open-Meteo (https://open-meteo.com): free for non-commercial use, no key.
import type { Place } from "./location.ts";

export type Units = "fahrenheit" | "celsius";

export type Condition =
  | "clear"
  | "partly"
  | "cloudy"
  | "windy"
  | "fog"
  | "drizzle"
  | "rain"
  | "downpour"
  | "thunder"
  | "sleet"
  | "snow"
  | "blizzard";

export type Weather = {
  temperature: number;
  condition: Condition;
  /** Sunrise and sunset pairs for today and the days after, Unix seconds. */
  sun: { rise: number; set: number }[];
  /** What the service itself said, for places where the sun does not rise or set. */
  isDay: boolean;
};

/** km/h, about 24 mph: branches move and it is hard to ignore. */
const WINDY = 38;

/** WMO weather codes: https://open-meteo.com/en/docs */
export function conditionFor(code: number, wind: number): Condition {
  if (code >= 95) return "thunder";
  if (code === 75 || code === 86) return "blizzard";
  if (code === 71 || code === 73 || code === 77 || code === 85) return wind >= WINDY ? "blizzard" : "snow";
  if (code === 56 || code === 57 || code === 66 || code === 67) return "sleet";
  if (code === 65 || code === 82) return "downpour";
  if (code === 61 || code === 63 || code === 80 || code === 81) return "rain";
  if (code >= 51 && code <= 55) return "drizzle";
  if (code === 45 || code === 48) return "fog";
  if (wind >= WINDY) return "windy";
  if (code <= 1) return "clear";
  return code === 2 ? "partly" : "cloudy";
}

export function isDaytime({ sun, isDay }: Pick<Weather, "sun" | "isDay">, now: number): boolean {
  // In polar day and night there are no sun times: both come back equal.
  const days = sun.filter(({ rise, set }) => rise > 0 && set > rise);
  if (days.length === 0) return isDay;
  return days.some(({ rise, set }) => now >= rise && now < set);
}

type Response = {
  current: { temperature_2m: number; weather_code: number; is_day: number; wind_speed_10m: number };
  daily: { sunrise: number[]; sunset: number[] };
};

export async function fetchWeather({ lat, lon }: Place, units: Units): Promise<Weather> {
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      "&current=temperature_2m,weather_code,is_day,wind_speed_10m&daily=sunrise,sunset" +
      `&temperature_unit=${units}&timeformat=unixtime&timezone=auto&forecast_days=2`,
  );
  if (!res.ok) throw new Error(`weather: HTTP ${res.status}`);

  const { current, daily } = (await res.json()) as Response;
  return {
    temperature: Math.round(current.temperature_2m),
    condition: conditionFor(current.weather_code, current.wind_speed_10m),
    sun: daily.sunrise.map((rise, i) => ({ rise, set: daily.sunset[i] })),
    isDay: current.is_day === 1,
  };
}

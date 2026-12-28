// Which animation goes with which weather, season and time of day.
// Shared with tools/render.mjs, so the app can only ask for files that were rendered.
import type { Condition } from "./weather.ts";

export type Season = "spring" | "summer" | "autumn" | "winter";

export const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];

/** South of the equator the seasons are reversed, and between the tropics it is always summer. */
export function seasonAt(latitude: number, date: Date): Season {
  if (Math.abs(latitude) < 23.5) return "summer";
  const month = (date.getUTCMonth() + (latitude < 0 ? 6 : 0)) % 12;
  if (month < 2 || month === 11) return "winter";
  return month < 5 ? "spring" : month < 8 ? "summer" : "autumn";
}

/** The season as drawn: falling snow always means bare trees, and a palm beach only has a high and a low season. */
export function drawnSeason(background: string, condition: Condition, season: Season): Season {
  if (condition === "snow" || condition === "blizzard") return "winter";
  if (background === "beach") return season === "autumn" || season === "winter" ? "winter" : "summer";
  return season;
}

export function animationName(background: string, condition: Condition, season: Season, daytime: boolean): string {
  return `${background}_${drawnSeason(background, condition, season)}_${condition}_${daytime ? "day" : "night"}`;
}

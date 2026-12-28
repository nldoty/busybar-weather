import { device } from "@shared/device";
import { errorText } from "@shared/errors";
import manifest from "./appmeta/manifest.json";
import type { Units } from "./weather.ts";

export type Settings = { location: string; units: Units; background: string };

/** Must match "version" and the options in appmeta/settings.json. */
const VERSION = 1;
const BACKGROUNDS = ["city", "suburb", "plains", "mountains", "lake", "beach"];

const DEFAULTS: Settings = { location: "", units: "fahrenheit", background: "city" };

export async function loadSettings(): Promise<Settings> {
  try {
    const { version, values } = await device.AppsSettingsGet({ app_id: manifest.id });
    if (version !== VERSION) return DEFAULTS;
    const { location, units, background } = values as Record<string, unknown>;
    return {
      location: typeof location === "string" ? location.trim() : DEFAULTS.location,
      units: units === "celsius" ? "celsius" : "fahrenheit",
      background: BACKGROUNDS.includes(background as string) ? (background as string) : DEFAULTS.background,
    };
  } catch (err) {
    console.error(`${manifest.id}: settings unavailable: ${errorText(err)}`);
    return DEFAULTS;
  }
}

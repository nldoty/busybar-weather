import { errorText } from "@shared/errors";
import manifest from "./appmeta/manifest.json";
import { findPlace, UnknownPlaceError, type Place } from "./location.ts";
import { panelBitmap } from "./panel.ts";
import { animationName, seasonAt } from "./scenery.ts";
import { show, type View } from "./screen.ts";
import { loadSettings, type Settings } from "./settings.ts";
import { fetchWeather, isDaytime, type Weather } from "./weather.ts";

const MINUTE = 60 * 1000;
/** Open-Meteo updates current conditions every 15 minutes. */
const REFRESH = 15 * MINUTE;
const FIRST_RETRY = MINUTE / 2;
/** Past this, a reading is too old to pass off as the current one. */
const STALE = 120 * MINUTE;
/** How often to check for sunrise, sunset and the next refresh. */
const TICK = MINUTE / 2;

/** The last place looked up, so a restart does not need the geocoder. */
const PLACE_KEY = "place";

let settings: Settings | undefined;
let place: Place | undefined;
let weather: Weather | undefined;
let fetchedAt = 0;
let problem: [string, string] | undefined;

let nextFetch = 0;
let retry = FIRST_RETRY;
let fetching = false;
let stopped = false;

function view(): View {
  const now = Date.now();
  if (!settings || !place || !weather || now - fetchedAt > STALE) {
    return { panel: panelBitmap(undefined), scenery: { message: problem ?? ["Weather", "Loading..."] } };
  }

  const { temperature, condition } = weather;
  const season = seasonAt(place.lat, new Date(now));
  const name = animationName(settings.background, condition, season, isDaytime(weather, now / 1000));
  return {
    panel: panelBitmap({ temperature, units: settings.units }),
    scenery: { animation: `animations/${name}.anim` },
  };
}

async function locate(text: string): Promise<Place> {
  try {
    const saved = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") as (Place & { text: string }) | null;
    if (saved?.text === text) return { lat: saved.lat, lon: saved.lon };
  } catch {
    // Unreadable: look it up again.
  }
  const found = await findPlace(text);
  localStorage.setItem(PLACE_KEY, JSON.stringify({ text, ...found }));
  return found;
}

async function refresh(): Promise<void> {
  if (fetching || !settings) return;
  if (settings.location === "") {
    problem = ["Set location", "in web app"];
    nextFetch = Infinity;
    return;
  }

  fetching = true;
  try {
    place = await locate(settings.location);
    weather = await fetchWeather(place, settings.units);
    fetchedAt = Date.now();
    nextFetch = fetchedAt + REFRESH;
    retry = FIRST_RETRY;
    problem = undefined;
  } catch (err) {
    console.error(`${manifest.id}: ${errorText(err)}`);
    if (err instanceof UnknownPlaceError) {
      problem = ["Not found:", settings.location.replace(/[^\x20-\x7E]/g, "?").slice(0, 12)];
      nextFetch = Infinity;
    } else {
      problem = ["No weather", "Check Wi-Fi"];
      nextFetch = Date.now() + retry;
      retry = Math.min(retry * 2, REFRESH);
    }
  } finally {
    fetching = false;
  }
}

async function update(force = false): Promise<void> {
  if (force || Date.now() >= nextFetch) await refresh();
  if (!stopped) await show(view());
}

function main(): void {
  const report = (err: unknown) => console.error(`${manifest.id}: ${errorText(err)}`);

  void show(view());
  const timer = setInterval(() => void update().catch(report), TICK);

  const unbind = listen("input", (event) => {
    if (stopped || event.key === "encoder" || event.action !== "short") return;

    if (event.key === "back") {
      stopped = true;
      clearInterval(timer);
      // Detaching the last listener ends the app, so let this handler return first.
      setTimeout(unbind, 0);
    } else {
      void update(true).catch(report);
    }
  });

  void loadSettings()
    .then((loaded) => {
      settings = loaded;
      return update();
    })
    .catch(report);
}

main();

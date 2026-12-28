import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { chooseMatch, parseLocation } from "../src/location.ts";
import { animationName, seasonAt, SEASONS } from "../src/scenery.ts";
import { HEIGHT, temperatureBitmaps, temperatureRows, WIDTH } from "../src/temperature.ts";
import { conditionFor, isDaytime, type Condition } from "../src/weather.ts";
import { CONDITIONS } from "../tools/weather.mjs";
import { SCENES } from "../tools/scenes.mjs";

test("locations are read as postal codes or cities", () => {
  assert.deepEqual(parseLocation("80302"), { kind: "postal", code: "80302", country: "US" });
  assert.deepEqual(parseLocation("80302-1234"), { kind: "postal", code: "80302", country: "US" });
  assert.deepEqual(parseLocation("10115, de"), { kind: "postal", code: "10115", country: "DE" });
  assert.deepEqual(parseLocation("M5V 2T6, CA"), { kind: "postal", code: "M5V", country: "CA" });
  assert.deepEqual(parseLocation("SW1A 1AA, GB"), { kind: "postal", code: "SW1A", country: "GB" });
  assert.deepEqual(parseLocation("Boulder, CO"), { kind: "city", city: "Boulder", region: "CO" });
  assert.deepEqual(parseLocation("Paris"), { kind: "city", city: "Paris", region: "" });
});

test("a region picks among cities of the same name", () => {
  const matches = [
    { latitude: 1, longitude: 1, country_code: "US", country: "United States", admin1: "Oregon" },
    { latitude: 2, longitude: 2, country_code: "US", country: "United States", admin1: "Maine" },
  ];
  assert.deepEqual(chooseMatch(matches, ""), { lat: 1, lon: 1 });
  assert.deepEqual(chooseMatch(matches, "maine"), { lat: 2, lon: 2 });
  assert.equal(chooseMatch(matches, "FR"), null);
});

test("every WMO code Open-Meteo sends has rendered scenery", () => {
  const codes = [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99];
  const used = new Set(codes.flatMap((code) => [conditionFor(code, 5), conditionFor(code, 60)]));
  assert.deepEqual([...used].sort(), Object.keys(CONDITIONS).sort());
});

test("backgrounds in the settings match the landscapes", () => {
  const { fields } = JSON.parse(readFileSync(new URL("../src/appmeta/settings.json", import.meta.url), "utf8"));
  assert.deepEqual(fields.background.options.map((o: { value: string }) => o.value), Object.keys(SCENES));
});

test("day follows sunrise and sunset, including tomorrow's", () => {
  const sun = [{ rise: 100, set: 200 }, { rise: 300, set: 400 }];
  const at = (now: number) => isDaytime({ sun, isDay: false }, now);
  assert.deepEqual([99, 100, 199, 200, 299, 300].map(at), [false, true, true, false, false, true]);
  assert.equal(isDaytime({ sun: [{ rise: 0, set: 0 }], isDay: true }, 50), true, "polar day");
});

test("seasons follow the hemisphere, and the tropics have none", () => {
  const months = ["2026-01-15", "2026-04-15", "2026-07-15", "2026-10-15", "2026-12-15"];
  const at = (lat: number) => months.map((day) => seasonAt(lat, new Date(day)));
  assert.deepEqual(at(40), ["winter", "spring", "summer", "autumn", "winter"]);
  assert.deepEqual(at(-34), ["summer", "autumn", "winter", "spring", "summer"]);
  assert.deepEqual(at(21.3), Array(5).fill("summer"));
});

test("every plausible temperature fits uncut, with its unit and a full outline", () => {
  for (const units of ["fahrenheit", "celsius"] as const) {
    for (let temperature = -99; temperature <= 135; temperature++) {
      const rows = temperatureRows({ temperature, units });
      assert.equal(rows.length, HEIGHT);
      assert.ok(rows.every((row) => row.length === WIDTH), `${temperature}`);
      const edge = [rows[0], rows[HEIGHT - 1], rows.map((r) => r[0]).join(""), rows.map((r) => r[WIDTH - 1]).join("")];
      assert.ok(edge.every((line) => !/[#o]/.test(line)), `${temperature} touches the edge`);
      assert.equal(rows.join("").split("o").length - 1, units === "fahrenheit" ? 8 : 7, `${temperature}`);
    }
  }
  assert.match(temperatureBitmaps({ temperature: 72, units: "fahrenheit" }).digits, /^! XPM2\n19 12 4 1\n/);
});

test("every animation the app can ask for is there, and nothing else", () => {
  const wanted = new Set<string>();
  for (const scene of Object.keys(SCENES)) {
    for (const condition of Object.keys(CONDITIONS) as Condition[]) {
      for (const season of SEASONS) {
        for (const day of [true, false]) wanted.add(`${animationName(scene, condition, season, day)}.anim`);
      }
    }
  }
  assert.deepEqual(readdirSync(new URL("../src/animations", import.meta.url)).sort(), [...wanted].sort());
});

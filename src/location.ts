// Turns what the user typed (a postal code or a city) into coordinates.
// Open-Meteo's geocoder comes first. zippopotam.us knows some postal codes it lacks, but misplaces others
// (Honolulu's 96801 is 1100 km out at sea), so it is only the fallback. Neither needs a key.

export type Place = { lat: number; lon: number };

/** The services answered, and the place is not there: retrying will not help. */
export class UnknownPlaceError extends Error {}

export type Query =
  | { kind: "postal"; code: string; country: string }
  | { kind: "city"; city: string; region: string };

export function parseLocation(text: string): Query {
  const [first, ...rest] = text.split(",").map((part) => part.trim());
  const region = rest.join(", ");
  if (!/\d/.test(first)) return { kind: "city", city: first, region };

  const country = (region || "US").toUpperCase();
  let code = first.toUpperCase();
  if (country === "US") code = code.slice(0, 5); // ZIP+4
  // Only the first half of these is in the public data.
  if (country === "CA") code = code.replace(/\s/g, "").slice(0, 3);
  if (country === "GB" && /\s/.test(code)) code = code.split(/\s+/)[0];
  return { kind: "postal", code, country };
}

/** The body, or null when the service has no such place. */
async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`geocoder: HTTP ${res.status}`);
  return res.json();
}

async function zippopotam(country: string, code: string): Promise<Place | null> {
  const data = (await getJson(
    `https://api.zippopotam.us/${encodeURIComponent(country)}/${encodeURIComponent(code)}`,
  )) as { places?: { latitude: string; longitude: string }[] } | null;
  const place = data?.places?.[0];
  return place ? { lat: Number(place.latitude), lon: Number(place.longitude) } : null;
}

export type Match = {
  latitude: number;
  longitude: number;
  country_code?: string;
  country?: string;
  admin1?: string;
  postcodes?: string[];
};

async function openMeteo(name: string, country?: string): Promise<Match[]> {
  const url =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10` +
    (country ? `&countryCode=${encodeURIComponent(country)}` : "");
  return ((await getJson(url)) as { results?: Match[] } | null)?.results ?? [];
}

const toPlace = (match: Match | undefined): Place | null =>
  match ? { lat: match.latitude, lon: match.longitude } : null;

// prettier-ignore
const STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

/** The biggest match comes first; a region narrows it by country code, country or state name. */
export function chooseMatch(matches: Match[], region: string): Place | null {
  if (region === "") return toPlace(matches[0]);
  const wanted = region.toLowerCase();
  return toPlace(
    matches.find((m) => [m.country_code, m.country, m.admin1].some((name) => name?.toLowerCase() === wanted)),
  );
}

async function findCity(city: string, region: string): Promise<Place | null> {
  const code = region.toUpperCase();
  // "Denver, CO" is Colorado before it is Colombia.
  if (STATES[code]) {
    const inState = chooseMatch(await openMeteo(city, "US"), STATES[code]);
    if (inState) return inState;
  }
  return chooseMatch(await openMeteo(city, /^[A-Z]{2}$/.test(code) ? code : undefined), region);
}

async function findPostal(code: string, country: string): Promise<Place | null> {
  const matches = await openMeteo(code, country);
  return toPlace(matches.find((m) => m.postcodes?.includes(code))) ?? (await zippopotam(country, code));
}

export async function findPlace(text: string): Promise<Place> {
  const query = parseLocation(text);
  const place =
    query.kind === "postal" ? await findPostal(query.code, query.country) : await findCity(query.city, query.region);
  if (!place) throw new UnknownPlaceError(text);
  return place;
}

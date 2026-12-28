// The temperature: white digits with a dark outline, drawn as bitmaps over the scenery.
// The bar's own fonts have neither an outline nor a degree sign, so the digits are drawn here.
import type { Units } from "./weather.ts";

/** Room for the widest reading and the outline around it. */
export const WIDTH = 19;
export const HEIGHT = 12;

type Glyph = string[];

/** Two-pixel strokes, for up to two digits. */
const LARGE: Record<string, Glyph> = {
  "0": [" #### ", "##  ##", "##  ##", "##  ##", "##  ##", "##  ##", "##  ##", "##  ##", "##  ##", " #### "],
  "1": ["  ##  ", " ###  ", "####  ", "  ##  ", "  ##  ", "  ##  ", "  ##  ", "  ##  ", "  ##  ", "######"],
  "2": [" #### ", "##  ##", "    ##", "    ##", "   ## ", "  ##  ", " ##   ", "##    ", "##    ", "######"],
  "3": [" #### ", "##  ##", "    ##", "    ##", "  ### ", "    ##", "    ##", "    ##", "##  ##", " #### "],
  "4": ["   ###", "  ####", " ## ##", "##  ##", "##  ##", "######", "    ##", "    ##", "    ##", "    ##"],
  "5": ["######", "##    ", "##    ", "##### ", "    ##", "    ##", "    ##", "    ##", "##  ##", " #### "],
  "6": [" #### ", "##  ##", "##    ", "##    ", "##### ", "##  ##", "##  ##", "##  ##", "##  ##", " #### "],
  "7": ["######", "    ##", "    ##", "   ## ", "   ## ", "  ##  ", "  ##  ", " ##   ", " ##   ", " ##   "],
  "8": [" #### ", "##  ##", "##  ##", "##  ##", " #### ", "##  ##", "##  ##", "##  ##", "##  ##", " #### "],
  "9": [" #### ", "##  ##", "##  ##", "##  ##", " #####", "    ##", "    ##", "    ##", "##  ##", " #### "],
};

/** One-pixel strokes, for three digits or a minus sign. */
const SLIM: Record<string, Glyph> = {
  "0": [" ## ", "#  #", "#  #", "#  #", "#  #", "#  #", "#  #", "#  #", "#  #", " ## "],
  "1": [" #", "##", " #", " #", " #", " #", " #", " #", " #", " #"],
  "2": [" ## ", "#  #", "   #", "   #", "  # ", "  # ", " #  ", "#   ", "#   ", "####"],
  "3": [" ## ", "#  #", "   #", "   #", " ## ", "   #", "   #", "   #", "#  #", " ## "],
  "4": ["#  #", "#  #", "#  #", "#  #", "#  #", "####", "   #", "   #", "   #", "   #"],
  "5": ["####", "#   ", "#   ", "### ", "   #", "   #", "   #", "   #", "#  #", " ## "],
  "6": [" ## ", "#  #", "#   ", "#   ", "### ", "#  #", "#  #", "#  #", "#  #", " ## "],
  "7": ["####", "   #", "   #", "  # ", "  # ", "  # ", " #  ", " #  ", " #  ", " #  "],
  "8": [" ## ", "#  #", "#  #", "#  #", " ## ", "#  #", "#  #", "#  #", "#  #", " ## "],
  "9": [" ## ", "#  #", "#  #", "#  #", " ###", "   #", "   #", "   #", "#  #", " ## "],
  "-": ["  ", "  ", "  ", "  ", "##", "##"],
};

/** A degree sign over a small letter, the letter a little dimmer. */
const UNITS: Record<Units, Glyph> = {
  fahrenheit: [" # ", "# #", " # ", "   ", "   ", "ooo", "o  ", "oo ", "o  ", "o  "],
  celsius: [" # ", "# #", " # ", "   ", "   ", " oo", "o  ", "o  ", "o  ", " oo"],
};

export type Reading = { temperature: number; units: Units };

/** The bitmap as rows: "#" digits, "o" the unit, "x" the outline, "." see-through. Flush right. */
export function temperatureRows({ temperature, units }: Reading): string[] {
  const text = String(temperature);
  const font = /^\d{1,2}$/.test(text) ? LARGE : SLIM;
  const glyphs = [...[...text].map((ch) => font[ch]), UNITS[units]];
  const rows = Array.from({ length: HEIGHT }, () => new Array<string>(WIDTH).fill("."));

  const width = glyphs.reduce((sum, glyph) => sum + glyph[0].length + 1, -1);
  let left = WIDTH - 1 - width;
  for (const glyph of glyphs) {
    glyph.forEach((line, y) => {
      for (let i = 0; i < line.length; i++) if (line[i] !== " ") rows[1 + y][left + i] = line[i];
    });
    left += glyph[0].length + 1;
  }

  const inked = (x: number, y: number) => rows[y]?.[x] === "#" || rows[y]?.[x] === "o";
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (inked(x, y)) continue;
      const near = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => inked(x + dx, y + dy)));
      if (near) rows[y][x] = "x";
    }
  }
  return rows.map((row) => row.join(""));
}

export type Bitmaps = { digits: string; outline: string };

/** Two XPM2 bitmaps, the format the bar draws: the outline is apart so that it can be see-through. */
export function temperatureBitmaps(reading: Reading): Bitmaps {
  const rows = temperatureRows(reading);
  const header = ["! XPM2", `${WIDTH} ${HEIGHT} 4 1`, ". c none"];
  const digits = [...header, "x c none", "# c #FFFFFF", "o c #B8B8B8", ...rows];
  const outline = [...header, "x c #000000", "# c none", "o c none", ...rows];
  return { digits: digits.join("\n"), outline: outline.join("\n") };
}

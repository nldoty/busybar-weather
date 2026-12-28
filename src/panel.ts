// The temperature panel: the left quarter of the screen, drawn as one bitmap.
// The bar's own fonts have no degree sign and none fills 18 pixels well, so the digits are drawn here.
import type { Units } from "./weather.ts";

export const PANEL_WIDTH = 18;
const HEIGHT = 16;
/** The last column stays dark, to set the panel off from the scenery. */
const USABLE = PANEL_WIDTH - 1;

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

/** Cold blue through mild green to hot red, by °F. */
const COLORS: [number, string][] = [
  [15, "#B79CFF"],
  [32, "#6FB4FF"],
  [50, "#5FE0E8"],
  [65, "#7CE87A"],
  [78, "#FFE04A"],
  [90, "#FF9F2E"],
  [Infinity, "#FF5A3C"],
];

function colorFor(fahrenheit: number): string {
  return COLORS.find(([below]) => fahrenheit < below)![1];
}

/** A degree sign over a small letter, the letter in the dimmer colour. */
const UNITS: Record<Units, Glyph> = {
  fahrenheit: [" # ", "# #", " # ", "   ", "   ", "ooo", "o  ", "oo ", "o  ", "o  "],
  celsius: [" # ", "# #", " # ", "   ", "   ", " oo", "o  ", "o  ", "o  ", " oo"],
};

function widthOf(glyphs: Glyph[]) {
  return glyphs.reduce((sum, glyph) => sum + glyph[0].length + 1, -1);
}

export type Reading = { temperature: number; units: Units };

/** The panel as rows of "#", "o" for the dimmer colour and "."; without a reading, dashes. */
export function panelRows(reading: Reading | undefined): string[] {
  const text = reading ? String(reading.temperature) : "--";
  const font = /^\d{1,2}$/.test(text) ? LARGE : SLIM;
  const glyphs = [...text].map((ch) => font[ch]);
  if (reading) glyphs.push(UNITS[reading.units]);
  const rows = Array.from({ length: HEIGHT }, () => new Array<string>(PANEL_WIDTH).fill("."));

  let x = Math.max(0, Math.floor((USABLE - widthOf(glyphs)) / 2));
  for (const glyph of glyphs) {
    glyph.forEach((line, y) => {
      for (let i = 0; i < line.length; i++) if (line[i] !== " " && x + i < USABLE) rows[3 + y][x + i] = line[i];
    });
    x += glyph[0].length + 1;
  }
  return rows.map((row) => row.join(""));
}

function dim(color: string): string {
  const channels = [1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * 0.6));
  return `#${channels.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** The panel as XPM2, the bitmap format the bar draws. */
export function panelBitmap(reading: Reading | undefined): string {
  let color = "#808080";
  if (reading) color = colorFor(reading.units === "celsius" ? reading.temperature * 1.8 + 32 : reading.temperature);
  return [
    "! XPM2",
    `${PANEL_WIDTH} ${HEIGHT} 3 1`,
    ". c #000000",
    `# c ${color}`,
    `o c ${dim(color)}`,
    ...panelRows(reading),
  ].join("\n");
}

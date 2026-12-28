// Writes the app's menu icons: `node tools/icons.mjs`. Run it after changing them; the PNGs are committed.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { encodePng } from "./png.mjs";

const COLORS = { y: [255, 210, 30], w: [255, 255, 255], s: [170, 200, 235], g: [70, 170, 80], b: [40, 110, 200], x: [136, 136, 136] };

function write(name, rows) {
  const pixels = Uint8Array.from(rows.flatMap((row) => [...row].flatMap((ch) => (COLORS[ch] ? [...COLORS[ch], 255] : [0, 0, 0, 0]))));
  writeFileSync(join(import.meta.dirname, "../src/appmeta", name), encodePng(pixels, rows[0].length, rows.length, 4));
}

write("icon_front_8x8.png", [" yy     ", "yyyy ww ", "yyywwwww", " ywwwwww", "  sssss ", "   gg   ", " gggggg ", "gggggggg"]);
write("icon_back_11x11.png", [
  "  x        ", "x   x      ", "  xxx xxx  ", "  xxxxxxxx ", "x xxxxxxxxx", "  xxxxxxxxx", "           ", "    x      ", "   xxx  x  ", "  xxxxxxxx ", "xxxxxxxxxxx",
]);

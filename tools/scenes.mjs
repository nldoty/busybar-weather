// The six landscapes. The temperature sits over the top right, x 53 and up and y 0 to 11, so that corner is kept quiet.
// Each draws itself onto a Layer; the weather engine lights it and adds sky and weather.
//
// ctx: { t: 0..1 through the loop, night, season, wind: 0..1, storm: 0..1 (rough water), skyLow: horizon colour, glint: sun or moon on water }
import { H, TAU, W, clamp, hex, mix, rand, scale } from "./canvas.mjs";

const WARM = hex("#FFC35A");

/** Broadleaf crowns, two kinds of tree each. Winter ones are bare. */
const LEAVES = {
  spring: ["#F4A3C4", "#8CCB5A"],
  summer: ["#4FA343", "#3E8F3C"],
  autumn: ["#D9502B", "#E8A02B"],
  winter: [null, null],
};
const GRASS = {
  spring: ["#62AE48", "#4E9A40"],
  summer: ["#4E8F45", "#3F7A3C"],
  autumn: ["#8A8F42", "#74783A"],
  winter: ["#8E8560", "#7A7354"],
};
const grass = (season, x, y) => mix(hex(GRASS[season][0]), hex(GRASS[season][1]), rand(x, y));
const wave = (t, cycles, phase = 0) => Math.sin(TAU * (t * cycles + phase));

function pine(l, x, base, height, color) {
  for (let i = 0; i < height; i++) {
    const half = Math.floor((i + 1) / 2.4);
    for (let dx = -half; dx <= half; dx++) l.px(x + dx, base - height + i, scale(color, dx < 0 ? 1.15 : 0.8));
  }
  l.px(x, base, hex("#5A3A22"));
}

/** Water between two rows, coloured by the sky above it. */
function water(l, ctx, top, bottom, deep, { sunX, speed = 2 }) {
  if (!ctx.night) deep = scale(deep, 0.25 + 0.75 * ctx.lightLevel);
  for (let y = top; y <= bottom; y++) {
    const depth = (y - top) / Math.max(1, bottom - top);
    const base = mix(mix(ctx.skyLow, deep, 0.45 + depth * 0.4), deep, 0.25);
    for (let x = 0; x < W; x++) {
      const ripple =
        wave(ctx.t, speed, x * 0.07 + y * 0.37) * 0.5 + wave(ctx.t, -speed + 1, x * 0.13 - y * 0.21) * 0.5;
      const chop = 0.1 + ctx.storm * 0.22;
      let c = scale(base, 1 + ripple * chop);
      if (ctx.glint) {
        const spread = 1.2 + depth * 3;
        const near = clamp(1 - Math.abs(x - sunX) / spread);
        const sparkle = clamp(wave(ctx.t, 4, rand(x, y) + y * 0.3) * 0.6 + 0.35);
        c = mix(c, ctx.glint, near * sparkle * 0.85);
      }
      l.light(x, y, c);
    }
  }
}

const city = {
  sun: [44, 4],
  draw(l, ctx) {
    const far = [4, 6, 6, 3, 5, 8, 8, 5, 4, 7, 7, 4, 6, 9, 6, 4, 5, 5];
    for (let x = 0; x < W; x++) {
      const h = x < 54 ? far[Math.floor(x / 3) % far.length] : 3 + (Math.floor(x / 3) % 2);
      for (let y = 14 - h; y < 14; y++) {
        l.px(x, y, mix(hex("#7E93B0"), hex("#93A5BD"), rand(Math.floor(x / 3), 5)));
        if (ctx.night && x % 3 !== 2 && y % 2 === 0 && rand(x, y, 3) > 0.72) l.light(x, y, scale(WARM, 0.32));
      }
    }

    const towers = [
      { x: 0, w: 6, h: 8, c: "#B5674B" },
      { x: 7, w: 5, h: 11, c: "#5C7FA8" },
      { x: 13, w: 7, h: 6, c: "#C99A62" },
      { x: 21, w: 5, h: 13, c: "#6E7FA0", spire: true },
      { x: 27, w: 6, h: 9, c: "#A8584A" },
      { x: 34, w: 5, h: 7, c: "#4F8C93" },
      { x: 40, w: 6, h: 5, c: "#C2A074" },
      { x: 47, w: 7, h: 10, c: "#6A74A6" },
      { x: 55, w: 5, h: 3, c: "#C46A4E" },
      { x: 61, w: 5, h: 2, c: "#4F8C93" },
      { x: 67, w: 5, h: 3, c: "#C99A62" },
    ];
    towers.forEach(({ x, w, h, c, spire }, n) => {
      const color = hex(c);
      const top = 14 - h;
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          l.px(x + i, top + j, scale(color, i === 0 ? 1.2 : i === w - 1 ? 0.65 : 1));
          const isWindow = i % 2 === 1 && i < w - 1 && j % 2 === 1 && j < h - 1;
          if (!isWindow) continue;
          const r = rand(n, i, j);
          if (!ctx.night) {
            l.px(x + i, top + j, mix(color, hex("#D8F0FF"), 0.55));
          } else if (r > 0.38) {
            // A few people turn their lights on and off.
            const on = r > 0.9 ? ((ctx.t + rand(j, i, n)) % 1) > 0.45 : true;
            l.light(x + i, top + j, on ? scale(r > 0.75 ? hex("#CFE6FF") : WARM, 0.55 + r * 0.45) : [10, 10, 16]);
          }
        }
      }
      if (spire) {
        l.px(x + 2, top - 1, hex("#8A96B0"));
        if ((ctx.t * 4) % 1 < 0.5) l.light(x + 2, top - 2, hex("#FF3020"));
        else l.px(x + 2, top - 2, hex("#70405A"));
      }
    });

    // Street trees in the gaps between the towers.
    [6, 20, 33, 46, 66].forEach((x, i) => {
      const leaf = LEAVES[ctx.season][i % 2];
      l.px(x, 13, hex("#6B4527"));
      if (leaf) {
        l.rect(x - 1, 11, 3, 2, hex(leaf));
        l.px(x, 10, scale(hex(leaf), 1.15));
      } else {
        for (const [dx, y] of [[0, 12], [-1, 11], [1, 11], [0, 10]]) l.px(x + dx, y, hex("#8A6A50"));
      }
    });

    l.rect(0, 14, W, 1, hex("#8C8C92"));
    l.rect(0, 15, W, 1, hex("#3C3E46"));
    l.sealFromSnow();
    for (let i = 0; i < W * 14; i++) l.noSnow[i] = 0;

    // Cars cross the whole street a whole number of times per loop, so the loop has no seam.
    const cars = [
      { c: "#E8402E", dir: 1, laps: 1, at: 0.1 },
      { c: "#F5C518", dir: 1, laps: 1, at: 0.55 },
      { c: "#E6EEF5", dir: -1, laps: 1, at: 0.3 },
    ];
    const lane = W + 14;
    for (const { c, dir, laps, at } of cars) {
      const p = ((ctx.t * laps + at) % 1) * lane - 7;
      const x = Math.round(dir > 0 ? p : W - 1 - p);
      l.rect(x, 15, 3, 1, hex(c));
      const front = dir > 0 ? x + 3 : x - 1;
      const back = dir > 0 ? x - 1 : x + 3;
      if (ctx.night) {
        l.light(front, 15, hex("#FFF2C0"));
        l.light(front + dir, 15, hex("#FFE9A0"), 0.4);
        l.light(back, 15, hex("#FF2010"), 0.8);
      }
    }
  },
};

const suburb = {
  sun: [35, 3],
  draw(l, ctx) {
    l.ground((x) => 11 + Math.sin(x * 0.16) * 1, (x, y) => grass(ctx.season, x, y));

    const house = (x, wall, roof, door, lit) => {
      const r = hex(roof);
      for (let j = 0; j < 4; j++) {
        for (let i = 4 - j; i <= 8 + j; i++) l.px(x + i, 5 + j, scale(r, i < 6 ? 1.1 : 0.85));
      }
      l.rect(x + 2, 9, 9, 5, hex(wall));
      l.rect(x + 10, 9, 1, 5, scale(hex(wall), 0.75));
      l.rect(x + 5, 11, 2, 3, hex(door));
      for (const wx of [x + 3, x + 8]) {
        for (let i = 0; i < 2; i++) {
          for (let j = 10; j < 12; j++) {
            if (wx === x + 3 && i === 1) continue;
            if (ctx.night && lit) l.light(wx + i, j, scale(WARM, 0.95));
            else l.px(wx + i, j, ctx.night ? hex("#30364A") : hex("#A9DDF5"));
          }
        }
      }
      if (ctx.night) l.light(x + 7, 11, hex("#FFD890"), 0.7);
    };

    const chimney = (x) => {
      l.rect(x, 4, 2, 3, hex("#9A4B3C"));
      if (ctx.season === "summer") return; // nobody lights a fire
      for (let k = 0; k < 4; k++) {
        const p = (ctx.t * 3 + k / 4) % 1;
        l.px(x + 0.5 + p * (2 + ctx.wind * 9) + wave(p, 1) * 0.4, 3 - p * 4 * (1 - ctx.wind * 0.6), hex("#D5D8DE"), 0.6 * (1 - p));
      }
    };

    const tree = (x, base, kind) => {
      l.rect(x, base - 2, 1, 3, hex("#6B4527"));
      const color = LEAVES[ctx.season][kind];
      if (!color) {
        const bark = hex("#8A6A50");
        for (const [dx, dy] of [[0, -3], [0, -4], [-1, -4], [1, -5], [-2, -5], [2, -6], [0, -5], [-1, -6], [0, -7], [-2, -7]]) l.px(x + dx, base + dy, bark);
        return;
      }
      const sway = Math.round(wave(ctx.t, 3 + Math.round(ctx.wind * 4), x * 0.05) * (0.3 + ctx.wind * 0.6));
      const c = hex(color);
      l.rect(x - 1 + sway, base - 7, 3, 1, scale(c, 1.2));
      l.rect(x - 2 + sway, base - 6, 5, 2, c);
      l.rect(x - 2, base - 4, 5, 1, scale(c, 0.9));
      l.rect(x - 1, base - 3, 3, 1, scale(c, 0.7));
    };

    chimney(8);
    house(0, "#F0E2C0", "#B4442F", "#7A2E22", true);
    tree(15, 13, 0);
    chimney(28);
    house(20, "#BFD9EA", "#4A5F86", "#E8E8E8", true);
    tree(35, 13, 1);
    house(39, "#EBC9A0", "#5D7A4C", "#8A4A2A", false);

    l.rect(0, 14, W, 1, scale(hex(GRASS[ctx.season][0]), 1.1));
    if (ctx.season === "autumn") for (const x of [12, 14, 17, 18, 32, 34, 36, 38, 41, 57, 60, 61, 65, 68]) l.px(x, 14, hex(LEAVES.autumn[x % 2]));
    if (ctx.season === "spring") for (const x of [3, 9, 21, 31, 33, 44, 49, 58, 63, 69]) l.px(x, 14, hex(x % 2 ? "#FFE04A" : "#FF7FA8"));
    l.rect(0, 15, W, 1, hex("#A9A59C"));
    for (let x = 14; x < 20; x++) if (x !== 15) l.rect(x, x % 2 ? 13 : 12, 1, x % 2 ? 1 : 2, hex("#F4F1EA"));

    // A back garden: fence and bushes, low enough to stay under the temperature.
    for (let x = 55; x < W; x++) l.rect(x, x % 2 ? 13 : 12, 1, x % 2 ? 1 : 2, hex("#F4F1EA"));
    [58, 63, 69].forEach((x, i) => {
      const leaf = LEAVES[ctx.season][i % 2] ?? "#7A6A54";
      l.rect(x, 13, 3, 1, scale(hex(leaf), 0.85));
      l.px(x + 1, 12, hex(leaf));
    });

    // A street lamp by the last house.
    l.rect(53, 8, 1, 7, hex("#555B66"));
    l.px(52, 8, hex("#555B66"));
    if (ctx.night) {
      l.light(52, 9, hex("#FFE2A0"));
      l.light(51, 10, hex("#FFD080"), 0.3);
      l.light(52, 10, hex("#FFD080"), 0.45);
    }
  },
};

const plains = {
  sun: [32, 4],
  draw(l, ctx) {
    const land = {
      spring: { hills: ["#7DB85A", "#8CC24E"], crop: ["#7CC043", "#4F9A36"], tips: "#A5DC62" },
      summer: { hills: ["#7FA05A", "#A8A048"], crop: ["#E0B040", "#B07C28"], tips: "#E8BE55" },
      autumn: { hills: ["#B0803C", "#A8763A"], crop: ["#B98A4C", "#8A6236"] },
      winter: { hills: ["#8C8A74", "#928668"], crop: ["#8A7A5C", "#6E604A"] },
    }[ctx.season];
    l.ground((x) => 9 + Math.sin(x * 0.09 + 1) * 0.8, () => hex(land.hills[0]));
    l.ground((x) => 10.4 + Math.sin(x * 0.12 + 3) * 0.7, () => hex(land.hills[1]));

    // Barn and silo.
    const red = hex("#C23B2C");
    l.rect(43, 5, 2, 6, hex("#C4CAD2"));
    l.px(43, 4, hex("#9AA3AE"));
    l.px(44, 4, hex("#9AA3AE"));
    l.rect(46, 7, 7, 4, red);
    l.rect(47, 6, 5, 1, hex("#8E9AA5"));
    l.rect(48, 5, 3, 1, hex("#8E9AA5"));
    l.rect(48, 8, 3, 3, hex("#F2E9DC"));
    l.rect(49, 9, 1, 2, scale(red, 0.7));
    if (ctx.night) l.light(49, 8, WARM);

    // Farm windmill: faster in the wind.
    const steel = hex("#D2D6DC");
    for (let y = 5; y < 12; y++) {
      const spread = Math.floor((y - 4) / 3);
      l.px(9 - spread, y, hex("#8A7A66"));
      l.px(9 + spread, y, hex("#8A7A66"));
    }
    const turns = 1 + Math.round(ctx.wind * 7);
    for (let k = 0; k < 4; k++) {
      const a = TAU * (ctx.t * turns + k / 4);
      for (const r of [1, 2, 3]) l.px(9 + Math.cos(a) * r, 4 + Math.sin(a) * r, steel, r === 3 ? 0.75 : 1);
    }
    l.px(9, 4, hex("#8A3A2A"));

    // Wheat, with gusts rolling through it. After the harvest there is only stubble, in still rows.
    const strength = land.tips ? 0.14 + ctx.wind * 0.16 : 0;
    for (let y = 12; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const gust = wave(ctx.t, 2 + Math.round(ctx.wind * 4), -x / 27 + y * 0.06);
        const grain = (rand(x, y, 7) - 0.5) * 0.28 + (land.tips ? 0 : y % 2 ? 0.12 : -0.12);
        l.px(x, y, scale(mix(hex(land.crop[0]), hex(land.crop[1]), (y - 12) / 4), 1 + gust * strength + grain));
        if (ctx.season === "spring" && rand(x, y, 8) > 0.93) l.px(x, y, hex(x % 2 ? "#FFE04A" : "#F07AA0"));
      }
    }
    for (let x = 0; land.tips && x < W; x++) {
      if (rand(x, 21) < 0.45) l.px(x + (wave(ctx.t, 2 + Math.round(ctx.wind * 4), -x / 27) > 0.4 ? 1 : 0), 11, hex(land.tips));
    }
    if (ctx.season === "autumn") {
      for (const [x, y] of [[17, 11], [25, 12], [34, 11], [58, 12], [66, 13]]) {
        l.rect(x, y, 3, 2, hex("#E6B84E"));
        l.px(x + 1, y, hex("#F6D274"));
        l.rect(x, y + 2, 3, 1, hex("#6E4E2A"));
      }
    }
  },
};

const mountains = {
  sun: [40, 3],
  draw(l, ctx) {
    const snowLine = { spring: 0, summer: -2.5, autumn: -1, winter: 4 }[ctx.season];
    const peak = (cx, top, slope, rock, snowTo) => {
      for (let x = 0; x < W; x++) {
        const jag = (rand(x, cx) - 0.5) * 1.1;
        const y0 = top + Math.abs(x - cx) * slope + (x === cx ? 0 : jag);
        for (let y = Math.max(0, Math.round(y0)); y < H; y++) {
          const lit = x < cx + (rand(y, cx) - 0.5) * 2;
          const snow = y < snowTo + snowLine + (rand(x, cx, 9) - 0.5) * 2.4;
          l.px(x, y, snow ? (lit ? hex("#F4F8FF") : hex("#A9BBD8")) : scale(hex(rock), lit ? 1.12 : 0.72));
        }
      }
    };
    peak(47, 4, 0.62, "#8796B4", 7);
    peak(4, 5, 0.6, "#8A99B5", 7);
    peak(19, 1, 0.72, "#6F7F9E", 6);
    peak(34, 5, 0.8, "#7384A2", 8);

    l.ground((x) => 11.6 + Math.sin(x * 0.17) * 0.9, (x, y) => {
      if (ctx.season === "winter") return mix(hex("#E4ECF6"), hex("#B4C4DA"), rand(x, y));
      if (ctx.season === "spring" && rand(x, y, 6) > 0.92) return hex(x % 2 ? "#FFE04A" : "#D890F0");
      return scale(grass(ctx.season, x, y), 0.88);
    });
    const dark = hex("#256B3C");
    // Larches turn gold before they drop their needles.
    const pale = hex({ spring: "#4FA854", summer: "#358A4C", autumn: "#E0A02C", winter: "#3E7A58" }[ctx.season]);
    [[2, 14, 6], [11, 14, 4], [15, 15, 6], [36, 14, 4], [48, 15, 7], [52, 14, 5], [58, 15, 3], [64, 14, 3], [69, 15, 4]].forEach(([x, base, h], i) => {
      pine(l, x, base, h, i % 2 ? pale : dark);
    });

    // A cabin in the valley.
    l.rect(24, 12, 6, 3, hex("#9A6236"));
    l.rect(23, 11, 8, 1, hex("#6E3B22"));
    l.rect(24, 10, 6, 1, hex("#7E4528"));
    if (ctx.night) {
      l.light(25, 13, WARM);
      l.light(28, 13, WARM);
    } else {
      l.px(25, 13, hex("#BFE4F5"));
      l.px(28, 13, hex("#BFE4F5"));
    }
    for (let k = 0; k < 4; k++) {
      const p = (ctx.t * 3 + k / 4) % 1;
      l.px(29 + p * (2 + ctx.wind * 8), 9 - p * 4 * (1 - ctx.wind * 0.6), hex("#DDE2EA"), 0.6 * (1 - p));
    }
  },
};

const lake = {
  sun: [23, 2.5],
  draw(l, ctx) {
    const winter = ctx.season === "winter";
    const forest = {
      spring: ["#5FA850", "#7CBF5A", "#3F8A50"],
      summer: ["#3F7F58", "#2F6A4A", "#37754F"],
      autumn: ["#D2642C", "#E0A030", "#A83E2A"],
      winter: ["#7A7468", "#5E6A60", "#8E8880"],
    }[ctx.season].map(hex);
    const ridge = (x) => 4.6 + Math.sin(x * 0.13 + 0.4) * 1.7 + Math.sin(x * 0.31) * 0.6 + Math.max(0, x - 48) * 0.12;
    l.ground(ridge, (x, y) => (winter && y < ridge(x) + 1.4 ? hex("#EEF4FC") : hex("#6D8FAE")));
    l.ground((x) => 6.8 + Math.sin(x * 0.19 + 2) * 1, (x, y) => forest[Math.floor(rand(x, y) * 3)]);

    water(l, ctx, 9, 15, ctx.night ? hex("#0C2140") : hex("#1F6FA8"), { sunX: 23 });
    l.noSnow.fill(1, 9 * W);

    // The far shore, upside down in the first rows of water.
    for (let x = 0; x < W; x++) l.light(x, 9, scale(forest[1], ctx.night ? 0.16 : 0.62 * ctx.lightLevel), 0.6 + 0.15 * wave(ctx.t, 2, x * 0.09));

    // Ice creeping out from the shore; the sailboat is laid up until spring.
    if (winter) {
      const ice = scale(hex("#DCEBF6"), ctx.night ? 0.3 : ctx.lightLevel);
      for (let y = 10; y < H; y++) for (let x = 0; x < 15 + (y - 10) * 2.4 + rand(y, 3) * 5; x++) l.light(x, y, scale(ice, 0.85 + rand(x, y) * 0.15), 0.85);
    }

    // Sailboat, crossing and rocking.
    const bob = Math.round(wave(ctx.t, 1 + Math.round(ctx.storm * 2)) * (0.35 + ctx.storm * 0.4));
    const bx = 34 + Math.round(wave(ctx.t, 1) * 3);
    const by = 11 + bob;
    for (let j = 0; !winter && j < 5; j++) {
      l.px(bx, by - 5 + j, hex("#8A6A48"));
      for (let i = 1; i <= Math.floor(j * 0.7) + 1; i++) l.px(bx + i, by - 5 + j, hex("#FFFFFF"));
      if (j > 1) l.px(bx - 1, by - 5 + j, hex("#F05A3C"));
    }
    if (!winter) {
      l.rect(bx - 2, by, 7, 1, hex("#C8442C"));
      l.rect(bx - 1, by + 1, 5, 1, hex("#7A2A1E"));
      if (ctx.night) l.light(bx, by - 6, hex("#FFF0C0"));
    }

    // Ducks, gone south in winter.
    if (!winter) {
      for (const [dx, phase] of [[58, 0], [62, 0.3]]) {
        const x = dx + Math.round(wave(ctx.t, 1, phase) * 1.6);
        const y = 13 + (phase ? 1 : 0);
        l.rect(x, y, 3, 1, hex("#8A6238"));
        l.px(x + 2, y - 1, hex("#2F8A4A"));
        l.px(x + 3, y - 1, hex("#F0B030"));
      }
    }

    // Near shore on the left: pines and a dock.
    for (let y = 10; y < H; y++) for (let x = 0; x < 5 + (y - 10) * 0.9; x++) l.px(x, y, grass(ctx.season, x, y));
    pine(l, 2, 12, 9, hex("#1F6A3C"));
    pine(l, 6, 13, 7, hex("#2F8048"));
    l.rect(9, 13, 11, 1, hex("#B98850"));
    for (const x of [11, 15, 19]) l.rect(x, 14, 1, 2, hex("#7A5630"));
    if (ctx.night) {
      l.px(19, 12, hex("#555555"));
      l.light(19, 11, hex("#FFD070"));
      for (let y = 14; y < H; y++) l.light(20, y, hex("#FFB850"), 0.25 + 0.2 * wave(ctx.t, 4, y * 0.3));
    }
  },
};

const beach = {
  sun: [22, 3],
  draw(l, ctx) {
    water(l, ctx, 7, 12, ctx.night ? hex("#0B2348") : hex("#1290B8"), { sunX: 22, speed: 3 });

    // Distant sailboat on the horizon.
    const sx = 34 + Math.round(wave(ctx.t, 1) * 2);
    l.px(sx, 5, hex("#FFFFFF"));
    l.rect(sx, 6, 2, 1, hex("#FFFFFF"));
    l.rect(sx - 1, 7, 4, 1, hex("#D8502E"));

    // Breakers rolling in.
    const foam = ctx.night ? hex("#7E93B8") : scale(hex("#F2FBFF"), ctx.lightLevel);
    for (let k = 0; k < 2; k++) {
      const p = (ctx.t * 2 + k / 2) % 1;
      for (let x = 0; x < W; x++) {
        const y = 8.4 + p * 3.6 + Math.sin(x * 0.22 + k * 2) * 0.5;
        if (rand(x, k, 11) < 0.35 + p * 0.5 + ctx.storm * 0.3) l.light(x, y, foam, (0.25 + ctx.storm * 0.35) * Math.sin(p * Math.PI) + 0.1);
      }
    }
    l.sealFromSnow();

    // Sand, and the swash running up it and draining.
    const swash = 12.4 + wave(ctx.t, 2, 0.1) * (0.7 + ctx.storm * 0.4);
    const edge = (x) => 12.2 + Math.sin(x * 0.12 + 1) * 0.5;
    for (let x = 0; x < W; x++) {
      const line = swash + Math.sin(x * 0.2 + 0.7) * 0.6;
      for (let y = Math.round(edge(x)) - 1; y < H; y++) {
        const dry = mix(...(ctx.season === "summer" ? [hex("#F2D48C"), hex("#DDB468")] : [hex("#D8C8A0"), hex("#BCA67C")]), rand(x, y) * 0.7);
        if (y > line) l.px(x, y, y - line < 1.4 ? scale(dry, 0.78) : dry);
        else if (y > line - 1) l.light(x, y, foam, 0.85);
      }
    }

    // Umbrella and towel in the high season, driftwood in the low.
    const summer = ctx.season === "summer";
    if (!summer) {
      l.rect(12, 14, 7, 1, hex("#8E7458"));
      l.px(13, 13, hex("#A68A6A"));
      l.px(17, 13, hex("#8E7458"));
      l.px(18, 12, hex("#A68A6A"));
    }
    if (summer) l.rect(13, 10, 1, 5, hex("#E8E2D4"));
    if (summer) ["  rwr  ", " rwwrr ", "rrwwrrw"].forEach((row, j) => l.sprite(10, 8 + j, [row], { r: hex("#F0453A"), w: hex("#FFF6EA") }));
    if (summer) l.rect(16, 14, 5, 1, hex("#2FB5C8"));

    // Sandcastle.
    if (summer) l.sprite(59, 12, ["a a a", "aaaaa", "aabaa"], { a: hex("#E0A850"), b: hex("#8A5A28") });

    // Palm, leaning and swaying.
    const sway = wave(ctx.t, 2 + Math.round(ctx.wind * 4)) * (0.4 + ctx.wind * 0.8) - ctx.wind * -1.2;
    for (let y = 4; y < 15; y++) l.px(48 - (14 - y) * 0.28 + (sway * (14 - y)) / 14, y, scale(hex("#A8743E"), y % 2 ? 1 : 0.78));
    const cx = 45.2 + sway;
    const fronds = [[-1, 0], [-2, 0], [-3, 1], [-4, 2], [-1, -1], [-2, -2], [-3, -2], [-4, -1], [1, 0], [2, 0], [3, 1], [4, 2], [1, -1], [2, -2], [3, -2], [4, -1], [0, -1], [0, 0]];
    for (const [dx, dy] of fronds) {
      const flex = Math.abs(dx) > 2 ? wave(ctx.t, 3 + Math.round(ctx.wind * 4), dx * 0.1) * 0.5 : 0;
      l.px(cx + dx + (ctx.wind > 0.5 && dx < 0 ? 1 : 0), 3 + dy + flex, scale(hex("#2FA34A"), dy < 0 ? 1.2 : 0.85));
    }
    l.px(cx, 4, hex("#7A4A22"));

    if (ctx.night) {
      // A small fire on the sand.
      const f = 0.75 + 0.25 * wave(ctx.t, 12) * wave(ctx.t, 8, 0.3);
      l.light(29, 13, scale(hex("#FFD040"), f));
      l.light(28, 14, scale(hex("#FF7A1E"), f));
      l.light(29, 14, scale(hex("#FFB030"), f));
      l.light(30, 14, scale(hex("#FF6A1E"), f));
      if (wave(ctx.t, 9) > 0) l.light(29, 12, hex("#FF8A20"), 0.6);
      for (const [x, y] of [[27, 15], [28, 15], [29, 15], [30, 15], [31, 15], [26, 14], [32, 14]]) l.light(x, y, hex("#C06A20"), 0.35 * f);
    }
  },
};

export const SCENES = { city, suburb, plains, mountains, lake, beach };

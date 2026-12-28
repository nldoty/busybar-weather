// Sky, light and weather, composed around a landscape into the frames of a seamless loop.
import { H, Layer, TAU, W, clamp, hex, mix, rand, scale } from "./canvas.mjs";
import { SCENES } from "./scenes.mjs";

export const FPS = 15;
export const FRAMES = 75; // 5 seconds

/** Colours are rounded to this step: invisible on the LEDs, and the files come out much smaller. */
const STEP = 6;

const c = hex;

/**
 * sky: [top, horizon] by day and by night. light: how the landscape is tinted by day.
 * puffs / deck: fair-weather and overcast cloud. rain / ice / snow: particle counts. frost: how white the ground gets.
 */
export const CONDITIONS = {
  clear: { day: [c("#1E78E0"), c("#8FD0FF")], night: [c("#03061C"), c("#101C48")], light: [1, 1, 1], sun: 1 },
  partly: { day: [c("#2A80DC"), c("#9CD2F8")], night: [c("#050920"), c("#142046")], light: [0.95, 0.95, 0.96], sun: 1, puffs: 1 },
  cloudy: { day: [c("#76869A"), c("#A9B6C4")], night: [c("#10141F"), c("#1E2433")], light: [0.72, 0.75, 0.8], deck: 1 },
  windy: { day: [c("#4A86BE"), c("#B4D2E4")], night: [c("#070C1E"), c("#18233E")], light: [0.9, 0.9, 0.9], sun: 0.7, puffs: 1, wind: 1 },
  fog: { day: [c("#98A2AA"), c("#B4BCC2")], night: [c("#181C24"), c("#2A303A")], light: [0.66, 0.68, 0.7], fog: 1 },
  drizzle: { day: [c("#64748A"), c("#94A4B4")], night: [c("#0E121C"), c("#1A2230")], light: [0.66, 0.7, 0.76], deck: 0.9, rain: 19, storm: 0.1 },
  rain: { day: [c("#46566C"), c("#74879C")], night: [c("#0A0E18"), c("#161E2C")], light: [0.55, 0.6, 0.68], deck: 0.8, rain: 45, storm: 0.35, wind: 0.2 },
  downpour: { day: [c("#334052"), c("#586A7E")], night: [c("#070A12"), c("#101722")], light: [0.44, 0.49, 0.57], deck: 0.65, rain: 85, storm: 0.8, wind: 0.5 },
  thunder: { day: [c("#262A42"), c("#4C4E6C")], night: [c("#06060F"), c("#141428")], light: [0.4, 0.42, 0.54], deck: 0.5, rain: 53, storm: 0.9, wind: 0.5, bolts: 1 },
  sleet: { day: [c("#5E7084"), c("#93A8B8")], night: [c("#0C121C"), c("#1A2634")], light: [0.6, 0.68, 0.76], deck: 0.85, rain: 13, ice: 27, frost: 0.45, storm: 0.3, wind: 0.3 },
  snow: { day: [c("#8494A8"), c("#B6C4D2")], night: [c("#121828"), c("#26304A")], light: [0.8, 0.84, 0.92], deck: 1, snow: 32, frost: 1 },
  blizzard: { day: [c("#8E9AA8"), c("#B8C2CC")], night: [c("#181E2A"), c("#2C3444")], light: [0.72, 0.76, 0.84], deck: 1, snow: 80, frost: 1, wind: 1, storm: 0.6, haze: 0.3 },
};

const NIGHT_LIGHT = [0.34, 0.4, 0.62];

const set = (buf, x, y, color, a) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  for (let k = 0; k < 3; k++) buf[i + k] += (color[k] - buf[i + k]) * a;
};

/** Point between pixels, shared over the four around it, so slow things glide instead of stepping. */
function soft(buf, x, y, color, a) {
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - x0, y - y0];
  set(buf, x0, y0, color, a * (1 - fx) * (1 - fy));
  set(buf, x0 + 1, y0, color, a * fx * (1 - fy));
  set(buf, x0, y0 + 1, color, a * (1 - fx) * fy);
  set(buf, x0 + 1, y0 + 1, color, a * fx * fy);
}

/** Smooth noise that repeats every `period` pixels across. */
function noise(x, y, period, seed) {
  const cell = 6;
  const cells = period / cell;
  const gx = x / cell;
  const gy = y / 3;
  const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
  const ease = (v) => v * v * (3 - 2 * v);
  const [fx, fy] = [ease(gx - ix), ease(gy - iy)];
  const at = (i, j) => rand(((i % cells) + cells) % cells, j, seed);
  const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx;
  const low = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
  return top + (low - top) * fy;
}

function drawSun(buf, [cx, cy], t, strength) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - cx, y - cy);
      const breathe = 1 + 0.12 * Math.sin(TAU * t * 2);
      set(buf, x, y, c("#FFE9A0"), strength * clamp(1 - d / (8 * breathe)) ** 2 * 0.75);
      const ray = Math.cos(8 * Math.atan2(y - cy, x - cx) + TAU * t);
      if (d > 3 && d < 6) set(buf, x, y, c("#FFF0B0"), strength * clamp(ray) * 0.4 * (1 - (d - 3) / 3));
      set(buf, x, y, c("#FFD21E"), strength * clamp(3.1 - d));
      set(buf, x, y, c("#FFF6B8"), strength * clamp(1.9 - d) * 0.7);
    }
  }
}

function drawMoon(buf, [cx, cy], strength) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - cx, y - cy);
      set(buf, x, y, c("#8FA6E0"), strength * clamp(1 - d / 7) ** 2 * 0.4);
      const bite = clamp(Math.hypot(x - cx - 1.6, y - cy + 1) - 1.9);
      set(buf, x, y, c("#FFF6DC"), strength * clamp(3 - d) * bite);
    }
  }
}

function drawStars(buf, t, amount) {
  for (let i = 0; i < 34; i++) {
    const twinkle = 0.55 + 0.45 * Math.sin(TAU * (t * (1 + Math.floor(rand(i, 4) * 3)) + rand(i, 3)));
    set(buf, Math.floor(rand(i, 1) * W), Math.floor(rand(i, 2) * 11), c("#E6EEFF"), amount * twinkle * (0.35 + rand(i, 5) * 0.65));
  }
}

/** Fair-weather clouds in two layers. Each layer repeats, and moves on by a whole repeat per loop. */
function drawPuffs(buf, t, night, wind) {
  const layers = [
    { period: 24, laps: wind ? 3 : 1, y: 2, size: 0.7, a: 0.75, seed: 2 },
    { period: 36, laps: wind ? 2 : 1, y: 4.4, size: 1.05, a: 0.95, seed: 1 },
  ];
  const [bright, shade] = night ? [c("#4A5678"), c("#28304C")] : [c("#FFFFFF"), c("#BCD0E4")];
  for (const { period, laps, y: cy, size, a, seed } of layers) {
    const blobs = [[-4, 0.6, 1.8], [-1.6, -0.4, 2.4], [1.4, -0.1, 2.2], [4, 0.7, 1.7]];
    for (let n = -1; n <= W / period + 1; n++) {
      const cx = n * period + t * laps * period + seed * 9;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          let cover = 0;
          for (const [bx, by, r] of blobs) {
            cover = Math.max(cover, clamp((r * size - Math.hypot((x - cx - bx * size) * 0.85, (y - cy - by * size) * 1.25)) * 1.2));
          }
          if (cover > 0 && y <= cy + 1.6 * size) set(buf, x, y, y > cy + 0.4 ? shade : bright, cover * a);
        }
      }
    }
  }
}

/** Overcast: a rolling ceiling with ragged undersides. */
function drawDeck(buf, t, level, night, wind) {
  const period = 36;
  const drift = t * period * (wind > 0.4 ? 2 : 1);
  const [bright, dark] = night ? [c("#39435A"), c("#161B28")] : [c("#D4DCE4"), c("#66748A")];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < W; x++) {
      const n = noise(x - drift, y, period, 31) * 0.65 + noise(x - drift * 2, y + 20, period, 47) * 0.35;
      const cover = clamp((n - 0.28 - Math.max(0, y - 3) * 0.1) * 3.2);
      set(buf, x, y, scale(mix(dark, bright, clamp(n * 1.5 - 0.3)), 0.35 + level * 0.65), cover * 0.9);
    }
  }
}

function drawFog(buf, t, night, amount) {
  const color = night ? c("#3C4452") : c("#C6CED4");
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const n = noise(x - t * 36, y, 36, 61) * 0.55 + noise(x + t * 36, y + 9, 36, 73) * 0.45;
      set(buf, x, y, color, amount * clamp(0.18 + n * 0.85 + (y > 9 ? 0.06 : 0), 0, 0.86));
    }
  }
}

/** One particle: falls a whole number of times per loop, from somewhere new each time. */
function fall(i, seed, t, laps, height) {
  const total = t * laps + rand(i, seed);
  const lap = Math.floor(total) % laps;
  return { y: (total % 1) * height - 3, x: rand(i, lap, seed + 1), depth: rand(i, seed + 2) };
}

function drawRain(buf, t, count, night, wind) {
  const color = night ? c("#7FA6DC") : c("#CFE6FF");
  const slant = -0.15 - wind * 0.5;
  for (let i = 0; i < count; i++) {
    const p = fall(i, 100, t, 9 + (i % 3), H + 6);
    const x = p.x * (W + 12) - p.y * slant - 6;
    const a = (0.35 + p.depth * 0.5) * (night ? 0.8 : 1);
    const length = count < 20 ? 2 : 3;
    for (let k = 0; k < length; k++) set(buf, Math.round(x + k * slant), Math.round(p.y - k), color, a * (1 - k * 0.28));
    // Splash where it lands.
    if (p.y > H - 2.2 && count > 25) set(buf, Math.round(x) + (i % 2 ? 1 : -1), H - 2, color, 0.35);
  }
}

function drawIce(buf, t, count, night) {
  for (let i = 0; i < count; i++) {
    const p = fall(i, 200, t, 6 + (i % 2), H + 6);
    // Pellets hop once when they hit the ground.
    const bounced = p.y > 13.5 ? 13.5 - (p.y - 13.5) * 0.8 : p.y;
    const color = night ? c("#A8C8E8") : c("#FFFFFF");
    set(buf, Math.round(p.x * (W + 8) - 6 + p.y * 0.35), Math.round(bounced), color, 0.6 + p.depth * 0.4);
  }
}

function drawSnow(buf, t, count, night, wind) {
  const color = night ? c("#D4DEF4") : c("#FFFFFF");
  for (let i = 0; i < count; i++) {
    const p = fall(i, 300, t, wind > 0.5 ? 3 + (i % 3) : 1 + (i % 2), H + 5);
    const drift = Math.sin(TAU * (t + rand(i, 9))) * 1.3;
    const x = p.x * (W + 30 * wind) - 28 * wind + p.y * wind * 1.9 + drift * (1 - wind * 0.7);
    soft(buf, x, p.y, color, 0.5 + p.depth * 0.5);
    if (wind > 0.5) soft(buf, x - 1.4, p.y - 0.7, color, 0.35);
  }
}

/** Streaks of air and tumbling leaves. */
function drawGusts(buf, t, night) {
  const air = night ? c("#8090B4") : c("#FFFFFF");
  for (let i = 0; i < 5; i++) {
    const head = ((t * (3 + (i % 2)) + rand(i, 401)) % 1) * (W + 34) - 4;
    const y = 1 + Math.floor(rand(i, 402) * 11);
    for (let k = 0; k < 11; k++) {
      set(buf, Math.round(head - k), Math.round(y + Math.sin((head - k) * 0.2 + i) * 0.7), air, 0.4 * (1 - k / 11));
    }
  }
  const leaves = [c("#E8802A"), c("#D8B030"), c("#7DB040")];
  for (let i = 0; i < 6; i++) {
    const p = (t * (2 + (i % 2)) + rand(i, 411)) % 1;
    const y = 4 + rand(i, 412) * 9 + Math.sin(TAU * (p * 2 + rand(i, 413))) * 1.8;
    set(buf, Math.round(p * (W + 6) - 3), Math.round(y), scale(leaves[i % 3], night ? 0.45 : 1), 0.95);
  }
}

/** Two strikes per loop: each a flash, a flicker and a fade. */
const STRIKES = [{ at: 0.14, x: 14 }, { at: 0.62, x: 37 }];
const FLASH = [1, 0.35, 0.9, 0.5, 0.25, 0.1];

function strikeAt(frame) {
  for (const { at, x } of STRIKES) {
    const age = frame - Math.round(at * FRAMES);
    if (age >= 0 && age < FLASH.length) return { x, power: FLASH[age], bolt: age < 4 };
  }
  return null;
}

function drawBolt(buf, { x, power }) {
  let bx = x;
  for (let y = 0; y < 12; y++) {
    bx += Math.round((rand(x, y) - 0.5) * 3.2);
    set(buf, bx - 1, y, c("#A090FF"), power * 0.4);
    set(buf, bx + 1, y, c("#A090FF"), power * 0.4);
    set(buf, bx, y, c("#FFFFF0"), power);
    if (y === 5) for (let k = 1; k < 4; k++) set(buf, bx + k, y + k, c("#E0D8FF"), power * 0.7);
  }
}

/** Snow settles on whatever has open air above it. */
function settle(layer, amount) {
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      const i = y * W + x;
      if (layer.alpha[i] < 0.9) continue;
      const open = y === 0 || layer.alpha[i - W] < 0.9;
      const below = layer.noSnow[i] ? 0 : open ? 0.95 : y >= 12 ? 0.62 : 0.12;
      const lit = layer.glow[i * 3] + layer.glow[i * 3 + 1] > 60;
      if (lit) continue;
      const white = amount < 1 ? c("#CFE4F2") : c("#F6FAFF");
      for (let k = 0; k < 3; k++) layer.surface[i * 3 + k] += (white[k] - layer.surface[i * 3 + k]) * below * amount;
    }
  }
}

export function renderFrame(sceneName, conditionName, season, night, frame) {
  const [scene, w] = [SCENES[sceneName], CONDITIONS[conditionName]];
  const t = frame / FRAMES;
  const wind = w.wind ?? 0;
  const [skyTop, skyLow] = night ? w.night : w.day;
  // Clouds and fog drift slowly enough to move on every other frame, which halves what they cost.
  const drift = (frame - (frame % 2)) / FRAMES;
  const strike = w.bolts ? strikeAt(frame) : null;
  const buf = new Float32Array(W * H * 3);

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) buf.set(mix(skyTop, skyLow, clamp(y / 10)), (y * W + x) * 3);
  if (night && w.sun) drawStars(buf, t, w.sun);
  if (w.sun && night) drawMoon(buf, scene.sun, w.sun);
  if (w.sun && !night) drawSun(buf, scene.sun, t, w.sun);
  if (w.puffs) drawPuffs(buf, drift, night, wind);
  if (w.deck) drawDeck(buf, drift, w.deck, night, wind);
  if (strike) {
    for (let i = 0; i < buf.length; i++) buf[i] += ([150, 145, 200][i % 3] - buf[i]) * strike.power * 0.45;
    if (strike.bolt) drawBolt(buf, strike);
  }

  const light = night ? NIGHT_LIGHT.map((v, k) => v * (0.55 + 0.45 * w.light[k])) : w.light;
  const layer = new Layer();
  scene.draw(layer, {
    t,
    season,
    night,
    wind,
    storm: w.storm ?? 0,
    skyLow,
    lightLevel: w.light[1],
    glint: w.sun ? (night ? c("#C8D4F0") : c("#FFF3B8")) : null,
  });
  if (w.frost) settle(layer, w.frost);

  const flash = strike ? strike.power * 0.5 : 0;
  for (let i = 0; i < W * H; i++) {
    const a = layer.alpha[i];
    for (let k = 0; k < 3; k++) {
      const lit = layer.surface[i * 3 + k] * (light[k] + flash) + layer.glow[i * 3 + k];
      buf[i * 3 + k] += (lit - buf[i * 3 + k]) * a;
    }
  }

  if (w.fog) drawFog(buf, drift, night, w.fog);
  if (w.haze) drawFog(buf, drift, night, w.haze);
  if (w.rain) drawRain(buf, t, w.rain, night, wind);
  if (w.ice) drawIce(buf, t, w.ice, night);
  if (w.snow) drawSnow(buf, t, w.snow, night, wind);
  if (wind === 1 && !w.snow) drawGusts(buf, t, night);

  return Uint8Array.from(buf, (v) => Math.min(255, Math.round(clamp(v, 0, 255) / STEP) * STEP));
}

export function renderLoop(sceneName, conditionName, season, night) {
  return Array.from({ length: FRAMES }, (_, frame) => renderFrame(sceneName, conditionName, season, night, frame));
}

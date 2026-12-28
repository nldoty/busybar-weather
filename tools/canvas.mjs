// Shared drawing primitives. Colours are [r, g, b] in 0..255, coordinates are pixels.
export const W = 72;
export const H = 16;
export const TAU = Math.PI * 2;

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const scale = (c, k) => c.map((v) => v * k);
export const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

/** Repeatable pseudo-random number in 0..1 from any integers. */
export function rand(...seeds) {
  let h = 0x811c9dc5;
  for (const s of seeds) {
    h = Math.imul(h ^ (s | 0), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}

/** Transparent layer. Each pixel has a surface colour, which the light tints, and a glow, which it does not. */
export class Layer {
  constructor() {
    this.surface = new Float32Array(W * H * 3);
    this.glow = new Float32Array(W * H * 3);
    this.alpha = new Float32Array(W * H);
    this.noSnow = new Uint8Array(W * H);
  }

  px(x, y, color, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
    const i = y * W + x;
    const total = a + this.alpha[i] * (1 - a);
    for (let c = 0; c < 3; c++) {
      this.surface[i * 3 + c] = (color[c] * a + this.surface[i * 3 + c] * this.alpha[i] * (1 - a)) / total;
      this.glow[i * 3 + c] *= 1 - a;
    }
    this.alpha[i] = total;
  }

  /** Unlit pixel: lamps, windows, water that already carries the sky's colour. */
  light(x, y, color, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    this.px(x, y, [0, 0, 0], a);
    const i = y * W + x;
    for (let c = 0; c < 3; c++) this.glow[i * 3 + c] += color[c] * a;
  }

  rect(x, y, w, h, color, a = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, color, a);
  }

  /** Fills from the given height down to the bottom edge. */
  ground(top, colorAt) {
    for (let x = 0; x < W; x++) for (let y = Math.max(0, Math.round(top(x))); y < H; y++) this.px(x, y, colorAt(x, y));
  }

  /** Rows of characters looked up in a palette; a space is transparent. */
  sprite(x, y, rows, palette) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => palette[ch] && this.px(x + i, y + j, palette[ch])));
  }

  /** Marks everything drawn so far as unable to hold snow (water, say). */
  sealFromSnow() {
    for (let i = 0; i < W * H; i++) this.noSnow[i] = this.alpha[i] > 0 ? 1 : 0;
  }
}

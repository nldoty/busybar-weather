import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { encodeAnim } from "../tools/anim.mjs";
import { H, W } from "../tools/canvas.mjs";
import { SCENES } from "../tools/scenes.mjs";
import { FPS, renderFrame, renderLoop } from "../tools/weather.mjs";

/** Decodes the way the firmware does, following its format header rather than the encoder. */
function decode(file) {
  assert.equal(file.toString("latin1", 0, 8), "bicycle1");
  const [width, height] = [file[9], file[10]];
  const frameCount = file.readUInt32LE(30);
  let at = 34 + file.readUInt32LE(18);
  assert.equal(file.readUInt32LE(34 + 8), at, "section points at the first frame");
  assert.equal(file.length, at + file.readUInt32LE(22), "frames chunk length");

  const frames = [];
  let screen = new Uint8Array(width * height * 3);
  for (let f = 0; f < frameCount; f++) {
    const encoding = file[at];
    const [maskBits, pixelBytes] = [file.readUInt16LE(at + 1), file.readUInt16LE(at + 3)];
    const mask = file.subarray(at + 5, at + 5 + Math.ceil(maskBits / 8));
    const data = file.subarray(at + 5 + mask.length, at + 5 + mask.length + pixelBytes);
    at += 5 + mask.length + pixelBytes;

    const pixels = [];
    if ((encoding & 15) === 0) {
      for (let i = 0; i < data.length; i += 3) pixels.push([data[i + 2], data[i + 1], data[i]]);
    } else {
      const seen = Array.from({ length: 64 }, () => [0, 0, 0]);
      let px = [0, 0, 0];
      for (let i = 0; i < data.length; ) {
        const b = data[i++];
        if (b === 0xfe) px = [data[i++], data[i++], data[i++]];
        else if (b >> 6 === 0) px = seen[b];
        else if (b >> 6 === 1) px = [px[0] + ((b >> 4) & 3) - 2, px[1] + ((b >> 2) & 3) - 2, px[2] + (b & 3) - 2];
        else if (b >> 6 === 2) {
          const [dg, n] = [(b & 63) - 32, data[i++]];
          px = [px[0] + dg + (n >> 4) - 8, px[1] + dg, px[2] + dg + (n & 15) - 8];
        } else for (let k = 0; k < (b & 63); k++) pixels.push(px);
        seen[(px[0] * 3 + px[1] * 5 + px[2] * 7 + 255 * 11) % 64] = px;
        pixels.push(px);
      }
    }

    screen = screen.slice();
    let next = 0;
    const mode = encoding >> 4;
    for (let i = 0; i < width * height; i++) {
      const present = mode === 1 || (mode === 4 && mask[i >> 3] & (128 >> (i & 7)));
      if (present) screen.set(pixels[next++], i * 3);
    }
    assert.equal(next, pixels.length, "every pixel is used");
    frames.push(screen);
  }
  return frames;
}

for (const [scene, condition, night] of [["city", "thunder", true], ["lake", "clear", false], ["beach", "blizzard", false]]) {
  test(`${scene} ${condition} survives encoding`, () => {
    const frames = Array.from({ length: 30 }, (_, i) => renderFrame(scene, condition, "winter", night, i + 15));
    frames.push(frames.at(-1)); // an unchanged frame
    assert.deepEqual(decode(encodeAnim(frames, W, H, FPS)), frames);
  });
}

// The catalog packs the committed files without rendering them, so they must not fall behind the code.
for (const scene of Object.keys(SCENES)) {
  test(`${scene}: the committed animation is what the code draws (else: npm run scenes)`, () => {
    const file = readFileSync(new URL(`../src/animations/${scene}_winter_rain_day.anim`, import.meta.url));
    assert.ok(file.equals(encodeAnim(renderLoop(scene, "rain", "winter", false), W, H, FPS)));
  });
}

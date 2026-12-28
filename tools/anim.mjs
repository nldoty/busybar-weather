// Encoder for the BUSY Bar .anim format ("bicycle1"), true colour, one "default" section.
// Format: https://github.com/busy-app/busybar-firmware/blob/dev/lib/anim_file/anim_file_format.h

const PIXELS_RAW = 0;
const PIXELS_QOI = 2;
const MASK_NONE = 0; // nothing changed since the last frame
const MASK_ALL = 1;
const MASK_BITMAP = 4;

const hash = (r, g, b) => (r * 3 + g * 5 + b * 7 + 255 * 11) % 64;

/** QOI without header or footer, over the changed pixels only. */
function qoi(pixels) {
  const out = [];
  const seen = new Int32Array(64).fill(-1);
  let [lr, lg, lb] = [0, 0, 0];
  let run = 0;
  const flush = () => {
    if (run > 0) out.push(0xc0 | (run - 1));
    run = 0;
  };

  for (let i = 0; i < pixels.length; i += 3) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const key = (r << 16) | (g << 8) | b;
    const slot = hash(r, g, b);

    if (r === lr && g === lg && b === lb) {
      seen[slot] = key;
      if (++run === 62) flush();
      continue;
    }
    flush();

    const dr = r - lr;
    const dg = g - lg;
    const db = b - lb;
    if (seen[slot] === key) {
      out.push(slot);
    } else if (dr >= -2 && dr < 2 && dg >= -2 && dg < 2 && db >= -2 && db < 2) {
      out.push(0x40 | ((dr + 2) << 4) | ((dg + 2) << 2) | (db + 2));
    } else if (dg >= -32 && dg < 32 && dr - dg >= -8 && dr - dg < 8 && db - dg >= -8 && db - dg < 8) {
      out.push(0x80 | (dg + 32), ((dr - dg + 8) << 4) | (db - dg + 8));
    } else {
      out.push(0xfe, r, g, b);
    }
    seen[slot] = key;
    [lr, lg, lb] = [r, g, b];
  }
  flush();
  return Buffer.from(out);
}

function encodeFrame(rgb, previous) {
  const count = rgb.length / 3;
  const mask = Buffer.alloc(Math.ceil(count / 8));
  const changed = [];

  for (let i = 0; i < count; i++) {
    const o = i * 3;
    if (previous && rgb[o] === previous[o] && rgb[o + 1] === previous[o + 1] && rgb[o + 2] === previous[o + 2]) continue;
    mask[i >> 3] |= 128 >> (i & 7);
    changed.push(rgb[o], rgb[o + 1], rgb[o + 2]);
  }

  const kept = changed.length / 3;
  const maskMode = kept === 0 ? MASK_NONE : kept === count ? MASK_ALL : MASK_BITMAP;
  const maskBytes = maskMode === MASK_BITMAP ? mask : Buffer.alloc(0);

  let mode = PIXELS_QOI;
  let pixels = qoi(changed);
  if (pixels.length >= changed.length) {
    mode = PIXELS_RAW;
    pixels = Buffer.from(changed);
    for (let i = 0; i < pixels.length; i += 3) [pixels[i], pixels[i + 2]] = [pixels[i + 2], pixels[i]]; // BGR
  }

  const maskBits = maskMode === MASK_BITMAP ? count : 0;
  const header = Buffer.alloc(5);
  header.writeUInt8(mode | (maskMode << 4), 0);
  header.writeUInt16LE(maskBits, 1);
  header.writeUInt16LE(pixels.length, 3);
  return { data: Buffer.concat([header, maskBytes, pixels]), maskBits, pixelBytes: pixels.length };
}

/** @param {Uint8Array[]} frames RGB, width * height * 3 bytes each */
export function encodeAnim(frames, width, height, fps) {
  const encoded = frames.map((frame, i) => encodeFrame(frame, frames[i - 1]));
  const chunk = Buffer.concat(encoded.map((f) => f.data));
  const name = Buffer.from("default\0");
  const sectionLength = 12 + name.length;

  const header = Buffer.alloc(36);
  header.write("bicycle1", 0, "latin1");
  header.writeUInt8(width, 9);
  header.writeUInt8(height, 10);
  header.writeUInt16LE(Math.max(...encoded.map((f) => f.maskBits)), 12);
  header.writeUInt16LE(Math.max(...encoded.map((f) => f.pixelBytes)), 14);
  header.writeUInt8(fps, 16);
  header.writeUInt32LE(sectionLength, 18);
  header.writeUInt32LE(chunk.length, 22);
  header.writeUInt32LE(1, 26);
  header.writeUInt32LE(frames.length, 30);

  const section = Buffer.alloc(12);
  section.writeUInt32LE(frames.length - 1, 4);
  section.writeUInt32LE(34 + sectionLength, 8);

  return Buffer.concat([header.subarray(0, 34), section, name, chunk]);
}

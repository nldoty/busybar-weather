// Renders every landscape in every weather, day and night, into src/animations/.
//   npm run scenes               all of them
//   npm run scenes -- --preview  also writes preview/index.html to look at them in a browser
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { encodeAnim } from "./anim.mjs";
import { H, W } from "./canvas.mjs";
import { encodePng } from "./png.mjs";
import { page } from "./preview.mjs";
import { SEASONS, animationName, drawnSeason } from "../src/scenery.ts";
import { SCENES } from "./scenes.mjs";
import { CONDITIONS, FPS, FRAMES, renderLoop } from "./weather.mjs";

const root = join(import.meta.dirname, "..");
const out = join(root, "src/animations");
const previewDir = join(root, "preview");

function renderOne({ scene, condition, season, day }, preview) {
  const frames = renderLoop(scene, condition, season, !day);
  const name = animationName(scene, condition, season, day);
  const data = encodeAnim(frames, W, H, FPS);
  writeFileSync(join(out, `${name}.anim`), data);
  // Previews are film strips: every frame stacked in one tall PNG.
  if (preview) writeFileSync(join(previewDir, `${name}.png`), encodePng(Buffer.concat(frames), W, H * FRAMES));
  return data.length;
}

async function main() {
  const preview = process.argv.includes("--preview");
  for (const dir of preview ? [out, previewDir] : [out]) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
  }

  const [scenes, conditions] = [Object.keys(SCENES), Object.keys(CONDITIONS)];
  const jobs = scenes.flatMap((scene) =>
    conditions.flatMap((condition) =>
      SEASONS.filter((season) => drawnSeason(scene, condition, season) === season).flatMap((season) =>
        [true, false].map((day) => ({ scene, condition, season, day })),
      ),
    ),
  );

  // Half the cores: quick, and leaves the computer usable.
  const threads = Math.max(1, Math.floor(availableParallelism() / 2));
  const sizes = await Promise.all(
    Array.from({ length: threads }, (_, n) => {
      const share = jobs.filter((_, i) => i % threads === n);
      return new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: { share, preview } });
        worker.once("message", resolve);
        worker.once("error", reject);
      });
    }),
  );
  console.log(`${jobs.length} animations, ${(sizes.reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} MB`);

  if (preview) {
    writeFileSync(join(previewDir, "index.html"), page(jobs.map(({ scene, condition, season, day }) => [scene, season, condition, day ? "day" : "night"]), { W, H, FPS, FRAMES }));
    console.log("open preview/index.html");
  }
}

if (isMainThread) await main();
else parentPort.postMessage(workerData.share.reduce((sum, job) => sum + renderOne(job, workerData.preview), 0));

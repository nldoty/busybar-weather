// A page that plays the film strips written by `npm run scenes -- --preview`.
const FILTERS = ["Background", "Season", "Weather", "Time"];

/** @param {string[][]} jobs [background, season, weather, time] of every animation */
export function page(jobs, { W, H, FPS, FRAMES }) {
  const start = { Season: "summer", Time: "day" };
  const selects = FILTERS.map((label, i) => {
    const names = [...new Set(jobs.map((job) => job[i]))];
    const options = ["all", ...names].map((n) => `<option${n === start[label] ? " selected" : ""}>${n}</option>`);
    return `<label>${label} <select>${options.join("")}</select></label>`;
  });
  return `<!DOCTYPE html>
<html lang="en"><meta charset="utf-8"><title>Weather Scenes preview</title>
<style>
  body { background: #111; color: #ddd; font: 14px system-ui; margin: 24px; }
  main { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 16px; margin-top: 16px; }
  figure { margin: 0; } figcaption { margin-top: 4px; color: #999; }
  canvas { width: 100%; image-rendering: pixelated; background: #000; }
  label { margin-right: 16px; }
</style>
${selects.join("\n")}
<main></main>
<script>
const jobs = ${JSON.stringify(jobs)};
let shown = [];
function show() {
  const wanted = [...document.querySelectorAll("select")].map((el) => el.value);
  shown = jobs.filter((job) => job.every((v, i) => wanted[i] === "all" || wanted[i] === v)).map((job) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: ${W}, height: ${H} });
    const strip = Object.assign(new Image(), { src: job.join("_") + ".png" });
    const figure = document.createElement("figure");
    const caption = document.createElement("figcaption");
    caption.textContent = job.join(" / ");
    figure.append(canvas, caption);
    return { figure, ctx: canvas.getContext("2d"), strip };
  });
  document.querySelector("main").replaceChildren(...shown.map((s) => s.figure));
}
document.querySelectorAll("select").forEach((el) => (el.onchange = show));
show();
setInterval(() => {
  const frame = Math.floor((performance.now() / 1000) * ${FPS}) % ${FRAMES};
  for (const { ctx, strip } of shown) if (strip.complete) ctx.drawImage(strip, 0, -frame * ${H});
}, 1000 / ${FPS});
</script>
</html>
`;
}

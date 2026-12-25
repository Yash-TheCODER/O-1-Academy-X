// Renders the lesson videos from lessons.json, and the illustrations and course covers from scenes.mjs.
//   node scripts/media/render.mjs [start of a lesson or scene name]
// Needs Playwright (npx playwright install chromium) and ffmpeg. The output is committed,
// so you only need to run this after changing a lesson.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { SCENES, shaderFor } from "./scenes.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const run = promisify(execFile);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const only = process.argv[2] ?? "";
const content = JSON.parse(await readFile(`${root}/backend/content/courses.json`));
const steps = JSON.parse(await readFile(`${root}/scripts/media/lessons.json`));
const durationsFile = `${root}/backend/content/durations.json`;
const durations = JSON.parse(await readFile(durationsFile).catch(() => "{}"));
const font = async (pkg, file) => `data:font/woff2;base64,${(await readFile(`${root}/node_modules/${pkg}/files/${file}`)).toString("base64")}`;

const css = `
  @font-face { font-family: Display; font-weight: 400 700; src: url(${await font("@fontsource-variable/instrument-sans", "instrument-sans-latin-wght-normal.woff2")}); }
  @font-face { font-family: Mono; font-weight: 100 900; src: url(${await font("@fontsource-variable/geist-mono", "geist-mono-latin-wght-normal.woff2")}); }
  * { box-sizing: border-box; margin: 0 }
  body { width: 960px; height: 540px; background: #1A2122; color: #DEE5E2; font-family: Display; overflow: hidden; position: relative }
  .title { position: absolute; left: 56px; top: 36px; font-size: 20px; color: #A3AFAC }
  .stage { position: absolute; inset: 96px 56px 196px; display: grid; place-items: center; align-content: center }
  .say { position: absolute; left: 56px; right: 56px; bottom: 80px; height: 100px; font-size: 32px; line-height: 1.25; font-weight: 600; display: flex; align-items: flex-end; text-wrap: balance }
  .say.big { height: auto; bottom: auto; top: 50%; transform: translateY(-50%); font-size: 48px; line-height: 1.15 }
  .bar { position: absolute; left: 56px; right: 56px; top: 72px; display: flex; gap: 6px }
  .bar i { flex: 1; height: 4px; border-radius: 2px; background: #344041 } .bar i.on { background: #8CC4B2 }
  pre { font: 500 21px/1.65 Mono; justify-self: start; width: 100% }
  pre div { padding: 0 16px; border-radius: 6px; white-space: pre } pre.hl div { color: #8F9C99 } pre div.on { color: #1A2122 !important; background: #8CC4B2 }
  .cells { display: flex; gap: 12px } .cell { text-align: center; font: 600 28px Mono }
  .cell b { display: grid; place-items: center; min-width: 88px; height: 88px; padding: 0 14px; border-radius: 10px; background: #242D2E; border: 2px solid #344041; font-weight: 600 }
  .cell.on b { background: #8CC4B2; border-color: #8CC4B2; color: #1A2122 }
  .cell span { display: block; height: 28px; margin-top: 10px; font: 500 17px Mono; color: #93C9A6 } .cell small { display: block; font: 500 15px Mono; color: #8F9C99; margin-bottom: 6px }
  .bars { width: 100%; display: grid; grid-template-columns: max-content 1fr; gap: 16px 20px; align-items: center; font: 500 20px Mono }
  .bars i { display: block; height: 32px; border-radius: 6px; background: #8783BD } .bars i.min { background: #8CC4B2 }
  .stack { display: flex; flex-direction: column-reverse; gap: 8px; width: 380px; min-height: 230px; border: 2px solid #344041; border-top: 0; border-radius: 0 0 12px 12px; padding: 12px }
  .stack div { font: 600 22px Mono; padding: 14px; text-align: center; border-radius: 8px; background: #242D2E } .stack div:last-child { background: #8CC4B2; color: #1A2122 }
  .flow { display: flex; align-items: center; gap: 14px; font-size: 22px; font-weight: 600 } .flow div { padding: 24px 22px; border-radius: 10px; background: #242D2E; border: 2px solid #344041 } .flow div.on { background: #8CC4B2; border-color: #8CC4B2; color: #1A2122 }
  .flow svg { flex: none }
  .ledger { width: 100%; font: 500 23px Mono; border-collapse: collapse } .ledger th { font-size: 16px; color: #8F9C99; font-weight: 500 }
  .ledger td, .ledger th { padding: 9px 16px; text-align: right; border-bottom: 2px solid #242D2E } .ledger :first-child { text-align: left } .ledger td:nth-child(2) { color: #93C9A6 } .ledger td:nth-child(3) { color: #B1ADDF }
  .ledger tr.total td { color: #8CC4B2; border: 0; font-weight: 700 }
`;
const esc = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;");

const visual = (step) => {
  const hl = step.hl ?? [];
  const on = (i) => (hl.includes(i) ? "on" : "");
  if (step.code) return `<pre class="${hl.length ? "hl" : ""}">${step.code.split("\n").map((line, i) => `<div class="${on(i)}">${esc(line) || " "}</div>`).join("")}</pre>`;
  if (step.array)
    return `<div class="cells">${step.array.map((v, i) => `<div class="cell ${on(i)}">${step.idx ? `<small>${i}</small>` : ""}<b>${esc(v)}</b><span>${esc(step.ptr?.[i] ?? "")}</span></div>`).join("")}</div>`;
  if (step.bars) {
    const max = Math.max(...step.bars.map(([, v]) => v));
    const min = Math.min(...step.bars.map(([, v]) => v));
    const equal = max === min;
    return `<div class="bars">${step.bars.map(([label, v]) => `<span>${esc(label)}</span><i class="${v === min ? "min" : ""}" style="width:${equal ? 6 : Math.max(1.5, (v / max) * 100)}%"></i>`).join("")}</div>`;
  }
  if (step.stack) return `<div class="stack">${step.stack.map((v) => `<div>${esc(v)}</div>`).join("")}</div>`;
  if (step.ledger)
    return `<table class="ledger"><tr><th>Account</th><th>Debit</th><th>Credit</th></tr>${step.ledger.map((row) => `<tr class="${row[0] === "Total" ? "total" : ""}">${row.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</table>`;
  if (step.flow)
    return `<div class="flow">${step.flow.map((v, i) => `<div class="${on(i)}">${esc(v)}</div>`).join('<svg width="34" height="16" fill="none" stroke="#8F9C99" stroke-width="2.5"><path d="M0 8h30M23 1l7 7-7 7"/></svg>')}</div>`;
  return "";
};

const frame = (title, list, i) => {
  const step = list[i];
  const picture = visual(step);
  return `<style>${css}</style><p class="title">${esc(title)}</p><div class="stage">${picture}</div>
    <p class="say ${picture ? "" : "big"}">${esc(step.say)}</p><div class="bar">${list.map((_, n) => `<i class="${n <= i ? "on" : ""}"></i>`).join("")}</div>`;
};

// Covers borrow from Indian banknotes: a soft paper colour, woven line patterns, and a clear
// window with one symbol. Every course has its own colour and its own pattern.
// Averages nine slightly shifted passes for smooth edges, and adds a little noise so that
// soft gradients do not show bands.
const paint = ({ source, width, height, passes }) => {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, premultipliedAlpha: false });
  const compile = (type, text) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, "#version 300 es\nvoid main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0, 1); }"));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, source));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.uniform2f(gl.getUniformLocation(program, "size"), width, height);
  const total = new Float32Array(width * height * 4);
  const pass = new Uint8Array(total.length);
  for (let i = 0; i < passes * passes; i++) {
    gl.uniform2f(gl.getUniformLocation(program, "jitter"), ((i % passes) + 0.5) / passes - 0.5, (Math.floor(i / passes) + 0.5) / passes - 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pass);
    for (let j = 0; j < total.length; j++) total[j] += pass[j];
  }
  const image = new ImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      const to = ((height - 1 - y) * width + x) * 4;
      const alpha = total[from + 3] / passes ** 2;
      for (let c = 0; c < 3; c++) image.data[to + c] = (alpha ? total[from + c] / passes ** 2 / (alpha / 255) : 0) + (Math.random() - 0.5) * 1.6;
      image.data[to + 3] = alpha;
    }
  }
  const output = Object.assign(document.createElement("canvas"), { width, height });
  output.getContext("2d").putImageData(image, 0, 0);
  return output.toDataURL("image/png");
};

const images = [
  ...Object.keys(SCENES).filter((name) => name !== "hero").map((name) => ({ name, file: content.courses.some(({ id }) => id === name) ? `covers/${name}` : `art/${name}`, width: 1120, height: 700 })),
  { name: "hero", file: "art/hero", width: 1500, height: 900 },
  { name: "hero", file: "art/hero-dark", width: 1500, height: 900, dark: true },
];

const work = await mkdtemp(path.join(os.tmpdir(), "lessons-"));
await mkdir(`${root}/public/media/lessons`, { recursive: true });
for (const folder of ["covers", "art"]) await mkdir(`${root}/public/media/${folder}`, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

const renderImage = async ({ name, file, width, height, dark }) => {
  const page = await browser.newPage();
  const data = await page.evaluate(paint, { source: shaderFor(SCENES[name], { dark }), width, height, passes: 3 });
  await page.close();
  const png = `${work}/${file.replace("/", "-")}.png`;
  await writeFile(png, Buffer.from(data.split(",")[1], "base64"));
  await run("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-c:v", "libwebp", "-quality", "84", `${root}/public/media/${file}.webp`]);
};

const renderLesson = async ({ id, title }) => {
  const list = steps[id].steps;
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  let playlist = "";
  let total = 0;
  for (let i = 0; i < list.length; i++) {
    await page.setContent(frame(title, list, i));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${work}/${id}-${i}.png` });
    const words = `${list[i].say} ${list[i].code ?? ""}`.split(/\s+/).length;
    const seconds = Math.min(9, Math.max(4, words * 0.32));
    total += seconds;
    playlist += `file '${work}/${id}-${i}.png'\nduration ${seconds}\n`;
  }
  playlist += `file '${work}/${id}-${list.length - 1}.png'\n`;
  await page.close();
  await writeFile(`${work}/${id}.txt`, playlist);
  await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", `${work}/${id}.txt`, "-t", `${total}`,
    "-r", "10", "-c:v", "libx264", "-tune", "stillimage", "-crf", "30", "-pix_fmt", "yuv420p", "-g", "50", "-movflags", "+faststart", `${root}/public/media/lessons/${id}.mp4`]);
  durations[id] = Math.round(total);
};

const lessons = content.courses.flatMap((course) => course.sections.flatMap((section) => section.lectures));
const jobs = [
  ...lessons.filter(({ id }) => id.startsWith(only)).map((lesson) => () => renderLesson(lesson)),
];
await Promise.all(Array.from({ length: 4 }, async () => { for (let job; (job = jobs.shift()); ) await job(); }));
for (const image of images.filter(({ name }) => name.startsWith(only))) await renderImage(image); // each one uses every core

await browser.close();
await rm(work, { recursive: true });
await writeFile(durationsFile, `${JSON.stringify(Object.fromEntries(lessons.map(({ id }) => [id, durations[id]])), null, 2)}\n`);
console.log("Done");

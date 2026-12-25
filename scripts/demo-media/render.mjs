// Renders the guest mode lessons and course covers from lessons.json and src/demo/content.json.
//   node scripts/demo-media/render.mjs [course-or-lesson-prefix]
// Needs Playwright (npx playwright install chromium) and ffmpeg. The output is committed,
// so you only need to run this after changing a lesson.
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const run = promisify(execFile);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const only = process.argv[2] ?? "";
const content = JSON.parse(await readFile(`${root}/src/demo/content.json`));
const steps = JSON.parse(await readFile(`${root}/scripts/demo-media/lessons.json`));
const durationsFile = `${root}/src/demo/durations.json`;
const durations = JSON.parse(await readFile(durationsFile).catch(() => "{}"));
const font = async (pkg, file) => `data:font/woff2;base64,${(await readFile(`${root}/node_modules/${pkg}/files/${file}`)).toString("base64")}`;

const css = `
  @font-face { font-family: Display; font-weight: 200 800; src: url(${await font("@fontsource-variable/bricolage-grotesque", "bricolage-grotesque-latin-wght-normal.woff2")}); }
  @font-face { font-family: Mono; font-weight: 100 800; src: url(${await font("@fontsource-variable/jetbrains-mono", "jetbrains-mono-latin-wght-normal.woff2")}); }
  * { box-sizing: border-box; margin: 0 }
  body { width: 960px; height: 540px; background: #000814; color: #F1F2FF; font-family: Display; overflow: hidden; position: relative }
  .title { position: absolute; left: 56px; top: 36px; font-size: 20px; color: #AFB2BF }
  .stage { position: absolute; inset: 84px 56px 176px; display: grid; place-items: center; align-content: center }
  .say { position: absolute; left: 56px; right: 56px; bottom: 56px; height: 104px; font-size: 32px; line-height: 1.25; font-weight: 600; display: flex; align-items: flex-end; text-wrap: balance }
  .say.big { height: auto; bottom: auto; top: 50%; transform: translateY(-50%); font-size: 48px; line-height: 1.15 }
  .bar { position: absolute; left: 56px; right: 56px; bottom: 26px; display: flex; gap: 6px }
  .bar i { flex: 1; height: 4px; border-radius: 2px; background: #2C333F } .bar i.on { background: #FFD60A }
  pre { font: 500 21px/1.65 Mono; justify-self: start; width: 100% }
  pre div { padding: 0 16px; border-radius: 6px; white-space: pre } pre.hl div { color: #838894 } pre div.on { color: #000814 !important; background: #FFD60A }
  .cells { display: flex; gap: 12px } .cell { text-align: center; font: 600 28px Mono }
  .cell b { display: grid; place-items: center; min-width: 88px; height: 88px; padding: 0 14px; border-radius: 10px; background: #161D29; border: 2px solid #2C333F; font-weight: 600 }
  .cell.on b { background: #FFD60A; border-color: #FFD60A; color: #000814 }
  .cell span { display: block; height: 28px; margin-top: 10px; font: 500 17px Mono; color: #06D6A0 } .cell small { display: block; font: 500 15px Mono; color: #6E727F; margin-bottom: 6px }
  .bars { width: 100%; display: grid; grid-template-columns: max-content 1fr; gap: 16px 20px; align-items: center; font: 500 20px Mono }
  .bars i { display: block; height: 32px; border-radius: 6px; background: #47A5C5 } .bars i.min { background: #FFD60A }
  .stack { display: flex; flex-direction: column-reverse; gap: 8px; width: 380px; min-height: 230px; border: 2px solid #2C333F; border-top: 0; border-radius: 0 0 12px 12px; padding: 12px }
  .stack div { font: 600 22px Mono; padding: 14px; text-align: center; border-radius: 8px; background: #161D29 } .stack div:last-child { background: #FFD60A; color: #000814 }
  .flow { display: flex; align-items: center; gap: 14px; font-size: 22px; font-weight: 600 } .flow div { padding: 24px 22px; border-radius: 10px; background: #161D29; border: 2px solid #2C333F } .flow div.on { background: #FFD60A; border-color: #FFD60A; color: #000814 }
  .flow svg { flex: none }
  .ledger { width: 100%; font: 500 23px Mono; border-collapse: collapse } .ledger th { font-size: 16px; color: #838894; font-weight: 500 }
  .ledger td, .ledger th { padding: 9px 16px; text-align: right; border-bottom: 2px solid #161D29 } .ledger :first-child { text-align: left } .ledger td:nth-child(2) { color: #06D6A0 } .ledger td:nth-child(3) { color: #7EC0D9 }
  .ledger tr.total td { color: #FFD60A; border: 0; font-weight: 700 }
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
    return `<div class="flow">${step.flow.map((v, i) => `<div class="${on(i)}">${esc(v)}</div>`).join('<svg width="34" height="16" fill="none" stroke="#838894" stroke-width="2.5"><path d="M0 8h30M23 1l7 7-7 7"/></svg>')}</div>`;
  return "";
};

const frame = (title, list, i) => {
  const step = list[i];
  const picture = visual(step);
  return `<style>${css}</style><p class="title">${esc(title)}</p><div class="stage">${picture}</div>
    <p class="say ${picture ? "" : "big"}">${esc(step.say)}</p><div class="bar">${list.map((_, n) => `<i class="${n <= i ? "on" : ""}"></i>`).join("")}</div>`;
};

// Flat drawings on a 640x360 canvas, one per course.
const ink = "#000814";
const line = (d, extra = "") => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const box = (x, y, w, h, filled) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${filled ? ink : "none"}" stroke="${ink}" stroke-width="8"/>`;
const covers = {
  payments: ["#EF476F", box(80, 110, 190, 130) + line("M80 155H270") + line("M300 175H396M374 153L398 175L374 197") + `<circle cx="490" cy="175" r="66" fill="${ink}"/><path d="M460 176L482 198L522 154" fill="none" stroke="#EF476F" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`],
  ledgers: ["#06D6A0", line("M320 60V300M250 300H390M150 110H490") + line("M150 110L100 220H200ZM490 110L440 220H540Z") + `<path d="M92 222H208A58 46 0 0 1 92 222ZM432 222H548A58 46 0 0 1 432 222Z" fill="${ink}"/>`],
  "big-o": ["#FFD60A", line("M120 60V300H530") + line("M130 290C300 285 380 220 420 70") + line("M130 290L520 130") + line("M130 262H520", 'stroke-dasharray="1 22"')],
  "hash-maps": ["#B4DAEC", [0, 1, 2, 3, 4].map((i) => box(300, 48 + i * 54, 90, 40, i === 3)).join("") + line("M120 180H190L250 230H280") + `<circle cx="100" cy="180" r="24" fill="${ink}"/>` + line("M395 230H440") + box(446, 210, 90, 40, true)],
  "two-pointers": ["#F79CB0", [0, 1, 2, 3, 4, 5].map((i) => box(92 + i * 78, 130, 62, 62, i > 0 && i < 5)).join("") + line("M201 270V220M186 236L201 218L216 236") + line("M435 270V220M420 236L435 218L450 236")],
  "event-loop": ["#7EC0D9", line("M430 120A130 130 0 1 0 446 220") + line("M446 76L432 124L384 112") + [0, 1, 2].map((i) => box(275, 122 + i * 44, 90, 30, i === 0)).join("")],
  "react-state": ["#FFD166", line("M320 96V150M320 150H200V200M320 150H440V200M440 250V290") + box(280, 50, 80, 50) + box(160, 200, 80, 50) + box(400, 200, 80, 50, true) + box(400, 288, 80, 40, true)],
  "express-apis": ["#C6D6E1", box(90, 90, 130, 180) + box(420, 90, 130, 180, true) + line("M240 140H396M376 120L398 140L376 160") + line("M400 220H244M264 200L242 220L264 240")],
  "mongo-indexes": ["#44E4BF", line("M320 90L200 170M320 90L440 170M200 170L140 260M200 170L260 260M440 170L380 260M440 170L500 260") + [[320, 90, 0], [200, 170], [440, 170, 0], [140, 260], [260, 260], [380, 260, 0], [500, 260]].map(([x, y, hit]) => `<circle cx="${x}" cy="${y}" r="26" fill="${hit === 0 ? ink : "#44E4BF"}" stroke="${ink}" stroke-width="8"/>`).join("")],
  "system-design": ["#E7BC5B", box(70, 145, 90, 70, true) + line("M170 180H250M250 180L330 90H380M250 180H380M250 180L330 270H380") + [60, 150, 240].map((y) => box(390, y, 80, 60)).join("") + line("M480 90L520 170M480 180H520M480 270L520 190") + `<ellipse cx="556" cy="150" rx="34" ry="14" fill="${ink}"/><path d="M522 150V212C522 230 590 230 590 212V150" fill="${ink}"/>`],
};

const work = await mkdtemp(path.join(os.tmpdir(), "lessons-"));
await mkdir(`${root}/public/demo/lessons`, { recursive: true });
await mkdir(`${root}/public/demo/covers`, { recursive: true });
const browser = await chromium.launch();

const renderCover = async (id) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const [color, art] = covers[id];
  await page.setContent(`<style>*{margin:0}svg{display:block;width:1280px;height:720px;background:${color}}</style><svg viewBox="0 0 640 360">${art}</svg>`);
  await page.screenshot({ path: `${work}/${id}.png` });
  await page.close();
  await run("ffmpeg", ["-y", "-loglevel", "error", "-i", `${work}/${id}.png`, "-vf", "scale=960:-1", "-quality", "82", `${root}/public/demo/covers/${id}.webp`]);
};

const renderLesson = async ({ id, title }) => {
  const list = steps[id];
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
    "-r", "10", "-c:v", "libx264", "-tune", "stillimage", "-crf", "30", "-pix_fmt", "yuv420p", "-g", "50", "-movflags", "+faststart", `${root}/public/demo/lessons/${id}.mp4`]);
  durations[id] = Math.round(total);
};

const lessons = content.courses.flatMap((course) => course.sections.flatMap((section) => section.lectures));
const jobs = [
  ...content.courses.filter(({ id }) => id.startsWith(only)).map(({ id }) => () => renderCover(id)),
  ...lessons.filter(({ id }) => id.startsWith(only)).map((lesson) => () => renderLesson(lesson)),
];
await Promise.all(Array.from({ length: 4 }, async () => { for (let job; (job = jobs.shift()); ) await job(); }));

await browser.close();
await rm(work, { recursive: true });
await writeFile(durationsFile, `${JSON.stringify(Object.fromEntries(lessons.map(({ id }) => [id, durations[id]])), null, 2)}\n`);
console.log("Done");

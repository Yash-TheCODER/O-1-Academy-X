// Takes the screenshots for the "One platform, three seats" section from guest mode.
//   npm run build && npm run preview -- --port 4173 &
//   node scripts/demo-media/screenshots.mjs http://localhost:4173
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const { chromium } = createRequire(import.meta.url)("playwright");
const site = process.argv[2] ?? "http://localhost:4173";
const target = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/assets/tour");
const work = await mkdtemp(path.join(os.tmpdir(), "tour-"));

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1000, height: 625 }, deviceScaleFactor: 1.4, reducedMotion: "reduce", colorScheme: "light" });
const page = await context.newPage();

const shoot = async (name, scrollTo) => {
  // Hide the navigation, so each picture shows only what its caption is about.
  await page.addStyleTag({ content: ".no-print, [role=status][class*=fixed] { display: none !important } ::-webkit-scrollbar { display: none }" });
  await page.waitForTimeout(700);
  await page.mouse.move(0, 0);
  await page.evaluate(() => window.scrollTo(0, 0));
  if (scrollTo) await scrollTo.evaluate((node) => window.scrollBy(0, node.getBoundingClientRect().top - 24));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${work}/${name}.png` });
  await promisify(execFile)("ffmpeg", ["-y", "-loglevel", "error", "-i", `${work}/${name}.png`, "-vf", "scale=1200:-1:flags=lanczos", "-quality", "80", `${target}/${name}.webp`]);
};
const enter = async (role) => {
  await page.goto(`${site}/guest`);
  await page.locator("main").getByRole("button", { name: new RegExp(`^${role}`) }).click();
  await page.waitForURL("**/dashboard/**");
};

await enter("Student");
await page.goto(`${site}/catalog`);
await page.getByText("10 courses").waitFor();
await shoot("catalog", page.getByPlaceholder(/Search by topic/));
for (const course of ["payments", "hash-maps"]) {
  await page.goto(`${site}/courses/${course}`);
  await page.getByRole("button", { name: "Add to cart" }).click();
}
await page.goto(`${site}/cart`);
await shoot("checkout");
await page.goto(`${site}/view-course/hash-maps`);
await page.goto(`${site}/view-course/express-apis`);
await page.waitForURL("**/sub-section/**");
await page.locator("video").evaluate(async (video) => {
  video.removeAttribute("controls");
  video.pause();
  video.currentTime = 11;
  await new Promise((resolve) => video.addEventListener("seeked", resolve, { once: true }));
});
await shoot("player");
await page.getByRole("button", { name: "Give me the key points" }).click();
await page.getByText("Answered by built-in rules").waitFor();
await shoot("helper", page.getByRole("heading", { name: /Stuck\?/ }));
await page.goto(`${site}/view-course/two-pointers`);
await page.getByRole("button", { name: "Finish the course" }).click();
await page.waitForURL("**/certificate/**");
await shoot("certificate");

await enter("Instructor");
await shoot("overview");
await page.goto(`${site}/dashboard/edit-course/express-apis?step=2`);
await shoot("builder");
await page.goto(`${site}/dashboard/earnings`);
await shoot("earnings");

await enter("Finance");
await shoot("finance");
await page.locator("details.group summary", { hasText: "Sale" }).first().click();
await shoot("journal", page.getByRole("heading", { name: "Journal" }));
await page.goto(`${site}/dashboard/finance`);
await page.getByRole("button", { name: "Run reconciliation", exact: true }).click();
await page.getByText(/Found 1 missing/).waitFor();
await shoot("reconcile", page.getByRole("heading", { name: "Reconciliation" }));

await page.goto(`${site}/dashboard/finance`);
await page.getByRole("button", { name: "Decide", exact: true }).click();
await page.getByRole("button", { name: "Draft a reply" }).click();
await page.getByText(/^Suggestion/).waitFor();
await shoot("dispute");

await browser.close();
await rm(work, { recursive: true });

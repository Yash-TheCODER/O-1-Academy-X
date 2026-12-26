import { defineConfig, devices } from "@playwright/test";

const PORT = 5300;
const OUT = "node_modules/.cache/e2e";

// Clicks through a preview build in a real browser. A preview brings its own sample server along
// (see src/services/preview.js), so this needs no database, keys or network.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    command: `npx vite build --outDir ${OUT} --emptyOutDir && npx vite preview --outDir ${OUT} --port ${PORT} --strictPort`,
    env: { VERCEL_ENV: "preview" },
    port: PORT,
    timeout: 120_000,
  },
});

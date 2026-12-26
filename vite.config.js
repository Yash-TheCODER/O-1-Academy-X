import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Same names as the Create React App version, so existing Vercel settings keep working.
  envPrefix: "REACT_APP_",
  // Vercel sets these during a build. The links to the source code point at this version, and a
  // preview knows that it is one (see src/services/preview.js).
  define: {
    "import.meta.env.REACT_APP_COMMIT": JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA ?? ""),
    "import.meta.env.REACT_APP_VERCEL_ENV": JSON.stringify(process.env.VERCEL_ENV ?? ""),
  },
  build: { outDir: "build" },
  server: { port: 3000 },
  test: {
    environment: "jsdom",
    env: { REACT_APP_BASE_URL: "http://api.test/api/v1" },
    setupFiles: "./src/test/setup.js",
    include: ["src/**/*.test.{js,jsx}"],
  },
});

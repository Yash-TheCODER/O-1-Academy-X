import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Same names as the Create React App version, so existing Vercel settings keep working.
  envPrefix: "REACT_APP_",
  // Vercel sets this during a build. It makes the links to the source code point at this version.
  define: { "import.meta.env.REACT_APP_COMMIT": JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA ?? "") },
  build: { outDir: "build" },
  server: { port: 3000 },
  test: {
    environment: "jsdom",
    env: { REACT_APP_BASE_URL: "http://api.test/api/v1" },
    setupFiles: "./src/test/setup.js",
    include: ["src/**/*.test.{js,jsx}"],
  },
});

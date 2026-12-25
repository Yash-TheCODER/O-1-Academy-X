import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Same names as the Create React App version, so existing Vercel settings keep working.
  envPrefix: "REACT_APP_",
  build: { outDir: "build" },
  server: { port: 3000 },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.js",
    include: ["src/**/*.test.{js,jsx}"],
  },
});

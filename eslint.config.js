import js from "@eslint/js";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  { ignores: ["build", "**/node_modules", "test-results", "playwright-report"] },
  js.configs.recommended,
  {
    files: ["src/**/*.{js,jsx}"],
    ...react.configs.flat.recommended,
    languageOptions: { ...react.configs.flat.recommended.languageOptions, globals: globals.browser, sourceType: "module" },
    settings: { react: { version: "18" } },
  },
  {
    files: ["src/**/*.{js,jsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off",
      "react/no-unescaped-entities": "off",
    },
  },
  { files: ["backend/**/*.js"], languageOptions: { sourceType: "commonjs", globals: globals.node } },
  { files: ["scripts/**/*.mjs", "e2e/**/*.js", "*.config.js"], languageOptions: { globals: { ...globals.node, document: "readonly", window: "readonly", ImageData: "readonly" } } },
];

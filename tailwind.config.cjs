// Colours are named by what they do, not by hue, and come from CSS variables in
// src/index.css. That is where the light and dark themes are defined.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const names = ["bg", "surface", "raised", "line", "ink", "body", "muted", "accent", "on-accent", "accent-soft", "good", "bad", "warn", "info", "info-soft"];

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    fontFamily: {
      sans: ["Inter Variable", "system-ui", "sans-serif"],
      display: ["Bricolage Grotesque Variable", "system-ui", "sans-serif"],
      mono: ["JetBrains Mono Variable", "ui-monospace", "monospace"],
    },
    colors: { transparent: "transparent", current: "currentColor", white: "#fff", black: "#000", ...Object.fromEntries(names.map((name) => [name, token(name)])) },
    extend: {
      maxWidth: { maxContent: "1240px" },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(0.75rem)" }, to: { opacity: "1", transform: "none" } },
        pop: { from: { opacity: "0", transform: "scale(0.97)" }, to: { opacity: "1", transform: "none" } },
        load: { from: { transform: "scaleX(0)" }, to: { transform: "scaleX(0.95)" } },
        unmask: { from: { transform: "translateY(110%)" }, to: { transform: "none" } },
      },
      animation: {
        rise: "rise 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both",
        pop: "pop 0.18s cubic-bezier(0.2, 0.8, 0.2, 1) both",
        unmask: "unmask 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) both",
        // Starts late, so fast page changes show no bar at all.
        load: "load 8s 0.15s cubic-bezier(0.1, 0.8, 0.2, 1) both",
      },
    },
  },
  plugins: [],
};

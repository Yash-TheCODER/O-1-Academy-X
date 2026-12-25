import { useSyncExternalStore } from "react";
import { writeStored } from "./storage";

const listeners = new Set();
const read = () => document.documentElement.dataset.theme ?? "light";

export const setTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  writeStored("theme", theme);
  listeners.forEach((listener) => listener());
};

export const useTheme = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => "light"
  );

// For canvas drawing, which cannot use CSS classes. Reads the page once, then only builds text,
// so the shades are cheap enough to ask for on every frame.
export const cssShades = (name) => {
  const channels = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  return (alpha = 1) => `rgb(${channels} / ${alpha})`;
};
export const cssColor = (name, alpha) => cssShades(name)(alpha);

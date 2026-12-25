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

// For canvas drawing, which cannot use CSS classes.
export const cssColor = (name, alpha = 1) => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()} / ${alpha})`;

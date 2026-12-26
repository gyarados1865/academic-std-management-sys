import { useSyncExternalStore } from "react";

export type Theme = "system" | "light" | "dark";

const media = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

const read = (): Theme => {
  try {
    const value = localStorage.getItem("theme");
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
};
let current = read();

const isDark = () => current === "dark" || (current === "system" && media.matches);

const apply = () => {
  const root = document.documentElement;
  root.dataset.theme = isDark() ? "dark" : "light";
  // The bar around the page on phones follows the choice, not the system. Same values as --canvas.
  const page = isDark() ? "#000000" : "#e9e8e5";
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => (meta.content = page));
  listeners.forEach((listener) => listener());
};
media.addEventListener("change", apply);
if (current !== "system") apply();

let fading = 0;
/** The colours ease over for a moment after a switch. See .theme-fading in styles.css. */
const fade = () => {
  const { classList } = document.documentElement;
  classList.add("theme-fading");
  window.clearTimeout(fading);
  fading = window.setTimeout(() => classList.remove("theme-fading"), 320);
};

export const setTheme = (theme: Theme) => {
  const before = isDark();
  current = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Without storage the choice lasts until the page is closed.
  }
  if (before !== isDark()) fade();
  apply();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const useTheme = () => useSyncExternalStore(subscribe, () => current);
export const useIsDark = () => useSyncExternalStore(subscribe, isDark);

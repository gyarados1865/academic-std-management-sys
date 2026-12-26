import { type ReactNode, createContext, useContext, useEffect, useState } from "react";
import { Appearance, Platform, useColorScheme } from "react-native";

import { storage } from "./storage";

/** Behind people without a photo: pastels with dark letters, the same in both themes. */
const tints: [string, string][] = [
  ["#e2defe", "#4236b0"],
  ["#e3f5c1", "#3e580b"],
  ["#ffe3c4", "#7c3a05"],
  ["#fbe0e4", "#9d2f3b"],
  ["#dcebf9", "#1c567d"],
];

/** The website's palette: stone or black ground, black or white pills, one vermilion card, and three inks for the marks. */
const light = {
  page: "#e9e8e5",
  card: "#ffffff",
  raised: "#f1f0ee",
  bar: "#dddbd7",
  line: "rgba(20, 20, 22, 0.1)",
  rule: "rgba(20, 20, 22, 0.08)",
  margin: "rgba(217, 42, 42, 0.38)",
  text: "#17181a",
  text2: "#54565a",
  muted: "#64666a",
  /** What is chosen or pressed. */
  pill: "#17181a",
  pillPressed: "#35373b",
  onPill: "#ffffff",
  /** What is new. */
  hot: "#de3412",
  accent: "#5b4be0",
  accentText: "#5143d6",
  accentSoft: "#ebe9fd",
  /** The accent mixed into the card colour, for the solid parts of drawings. */
  accentFill: "#bab3f2",
  onAccent: "#ffffff",
  present: "#5b4be0",
  late: "#e8860c",
  absent: "#d92a2a",
  absentSoft: "rgba(217, 42, 42, 0.08)",
  danger: "#bf2a1e",
  good: "#0f7040",
  scrim: "rgba(20, 20, 22, 0.45)",
  /** Red, orange and violet: the book covers and the globe. */
  logo: ["#f03a17", "#ff9a3d", "#5b4be0"],
  tints,
};
export type Colors = typeof light;

const dark: Colors = {
  page: "#000000",
  card: "#16181a",
  raised: "#232629",
  bar: "#33373b",
  line: "rgba(255, 255, 255, 0.1)",
  rule: "rgba(255, 255, 255, 0.08)",
  margin: "rgba(239, 68, 88, 0.45)",
  text: "#f6f5f3",
  text2: "#b2b3b5",
  muted: "#96999c",
  pill: "#ffffff",
  pillPressed: "#d9d8d5",
  onPill: "#111315",
  hot: "#de3412",
  accent: "#8074ff",
  accentText: "#a49bff",
  accentSoft: "#292645",
  accentFill: "#433f7a",
  onAccent: "#ffffff",
  present: "#8074ff",
  late: "#d08d12",
  absent: "#ef4458",
  absentSoft: "rgba(239, 68, 88, 0.12)",
  danger: "#ff7d72",
  good: "#3fcf7f",
  scrim: "rgba(0, 0, 0, 0.65)",
  logo: ["#ff4a22", "#ffa552", "#8478ff"],
  tints,
};

export type Theme = "system" | "light" | "dark";
type Value = { colors: Colors; isDark: boolean; theme: Theme; setTheme: (theme: Theme) => void };
const ThemeContext = createContext<Value | null>(null);

const saved = (): Theme => {
  const value = storage.getItem("theme");
  return value === "light" || value === "dark" ? value : "system";
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setTheme] = useState(saved);
  const system = useColorScheme();
  const isDark = theme === "system" ? system === "dark" : theme === "dark";

  // The date picker and the keyboard follow the system's idea of the theme.
  useEffect(() => {
    if (Platform.OS !== "web") Appearance.setColorScheme(theme === "system" ? "unspecified" : theme);
  }, [theme]);

  const change = (next: Theme) => {
    storage.setItem("theme", next);
    setTheme(next);
  };
  return <ThemeContext value={{ colors: isDark ? dark : light, isDark, theme, setTheme: change }}>{children}</ThemeContext>;
};

export const useTheme = () => useContext(ThemeContext)!;
export const useColors = () => useTheme().colors;

/** Whether something lies on a card or on the open page. Fields and quiet buttons take one step from what is behind them. */
export const OnCard = createContext(false);
export const useControl = () => {
  const colors = useColors();
  return useContext(OnCard) ? colors.raised : colors.card;
};

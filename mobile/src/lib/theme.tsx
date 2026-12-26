import { type ReactNode, createContext, useContext, useEffect, useState } from "react";
import { Appearance, Platform, useColorScheme } from "react-native";

import { storage } from "./storage";

/** The website's palette: lavender greys, one violet for what is pressed or chosen, and the register's three inks. */
const light = {
  page: "#f5f4f8",
  card: "#ffffff",
  raised: "#f1f0f6",
  bar: "#e6e4ee",
  line: "rgba(24, 20, 48, 0.1)",
  rule: "rgba(24, 20, 48, 0.08)",
  margin: "rgba(208, 54, 79, 0.42)",
  text: "#17151e",
  text2: "#54515f",
  muted: "#6d6a79",
  accent: "#5548d2",
  accentPressed: "#473bb9",
  accentText: "#4d40c4",
  accentSoft: "#edebfb",
  /** The accent mixed into the card colour, for the solid parts of drawings. */
  accentFill: "#b8b2ec",
  onAccent: "#ffffff",
  present: "#12805f",
  late: "#c08900",
  absent: "#d0364f",
  absentSoft: "rgba(208, 54, 79, 0.08)",
  danger: "#b83232",
  good: "#1a7a4a",
  gold: "#c98a1b",
  /** Red, orange and violet: the book covers and the globe. */
  logo: ["#f03a17", "#ff9a3d", "#5b4be0"],
  scrim: "rgba(20, 17, 44, 0.4)",
  /** Background and letters behind people without a photo. */
  tints: [
    ["#edebfb", "#4d40c4"],
    ["#dff3e8", "#17693f"],
    ["#fbeed6", "#80520a"],
    ["#fbe4e6", "#9d2f3b"],
    ["#dff0f7", "#1c617d"],
  ] as [string, string][],
};
export type Colors = typeof light;

const dark: Colors = {
  page: "#131218",
  card: "#1e1d25",
  raised: "#2a2833",
  bar: "#363441",
  line: "rgba(238, 236, 250, 0.11)",
  rule: "rgba(238, 236, 250, 0.09)",
  margin: "rgba(226, 86, 111, 0.42)",
  text: "#f0eff5",
  text2: "#aba8b8",
  muted: "#918e9e",
  accent: "#9186f4",
  accentPressed: "#a398f8",
  accentText: "#b3abfa",
  accentSoft: "#2c2945",
  accentFill: "#4e497c",
  onAccent: "#14112c",
  present: "#2fa77f",
  late: "#c08f22",
  absent: "#e2566f",
  absentSoft: "rgba(226, 86, 111, 0.12)",
  danger: "#ff9191",
  good: "#4cc38a",
  gold: "#e0b25a",
  logo: ["#ff4a22", "#ffa552", "#8478ff"],
  scrim: "rgba(0, 0, 0, 0.6)",
  tints: [
    ["#2f2b4e", "#b9b2fb"],
    ["#1c3b2b", "#6ed3a1"],
    ["#40321a", "#e5b75f"],
    ["#452529", "#f79aa2"],
    ["#1c3743", "#7cc9e6"],
  ],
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

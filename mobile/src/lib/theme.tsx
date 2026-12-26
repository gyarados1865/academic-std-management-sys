import { type ReactNode, createContext, useContext, useEffect, useState } from "react";
import { Appearance, Platform, useColorScheme } from "react-native";

import { storage } from "./storage";

/** The website's palette: neutral surfaces, and three inks from the paper register. */
const light = {
  page: "#f7f8fa",
  deep: "#f1f2f5",
  card: "#ffffff",
  raised: "#eff1f4",
  line: "rgba(23, 25, 31, 0.1)",
  rule: "rgba(42, 93, 176, 0.16)",
  margin: "rgba(200, 57, 63, 0.42)",
  text: "#17191f",
  text2: "#4d5159",
  muted: "#696d76",
  accent: "#2a5db0",
  accentPressed: "#244f97",
  accentText: "#2a5db0",
  accentSoft: "rgba(42, 93, 176, 0.1)",
  onAccent: "#ffffff",
  present: "#2a5db0",
  late: "#b87d12",
  absent: "#c8393f",
  absentSoft: "rgba(200, 57, 63, 0.08)",
  danger: "#b42f35",
  good: "#15803d",
  scrim: "rgba(15, 20, 32, 0.4)",
};
export type Colors = typeof light;

const dark: Colors = {
  page: "#141415",
  deep: "#0f0f10",
  card: "#19191b",
  raised: "#232326",
  line: "rgba(237, 237, 240, 0.1)",
  rule: "rgba(100, 150, 230, 0.16)",
  margin: "rgba(224, 67, 79, 0.45)",
  text: "#ededf0",
  text2: "#a4a5ad",
  muted: "#8b8c94",
  accent: "#6496e6",
  accentPressed: "#7aa6ec",
  accentText: "#8fb4f2",
  accentSoft: "rgba(100, 150, 230, 0.12)",
  onAccent: "#0f1420",
  present: "#6496e6",
  late: "#b99a2c",
  absent: "#e0434f",
  absentSoft: "rgba(224, 67, 79, 0.1)",
  danger: "#ff8d90",
  good: "#4cc38a",
  scrim: "rgba(0, 0, 0, 0.6)",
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

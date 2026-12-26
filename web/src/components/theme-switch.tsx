import { Moon, Sun } from "lucide-react";

import { setTheme, useIsDark } from "../lib/theme";
import { IconButton } from "./ui";

/** Light or dark in one press. Following the system is a third choice, on the account page. */
export const ThemeSwitch = ({ className }: { className?: string }) => {
  const dark = useIsDark();
  const Icon = dark ? Sun : Moon;
  return (
    <IconButton label={dark ? "Use the light theme" : "Use the dark theme"} onClick={() => setTheme(dark ? "light" : "dark")} className={className}>
      <Icon size={18} strokeWidth={1.5} aria-hidden />
    </IconButton>
  );
};

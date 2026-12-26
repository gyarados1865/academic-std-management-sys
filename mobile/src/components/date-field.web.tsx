import { useTheme } from "@/lib/theme";
import type { DateFieldProps } from "./date-field";
import { Field } from "./fields";

/** Only for the browser preview, which has no native date picker. */
export const DateField = ({ label, value, onChange, hint, error, optional, min, max, bare }: DateFieldProps) => {
  const { colors, isDark } = useTheme();
  const control = (
    <input
      type="date"
      aria-label={label}
      value={value}
      min={min}
      max={max}
      onChange={(event) => onChange(event.target.value)}
      style={{ height: bare ? 38 : 46, boxSizing: "border-box", width: bare ? undefined : "100%", borderRadius: 10, border: `1px solid ${colors.line}`, background: colors.card, color: colors.text, padding: "0 12px", font: "15px PlexSans", colorScheme: isDark ? "dark" : "light" }}
    />
  );
  return bare ? control : <Field {...{ label, hint, error, optional }}>{control}</Field>;
};

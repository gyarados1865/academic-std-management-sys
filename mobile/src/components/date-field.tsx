import { day, today } from "@shared/format";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import Calendar from "lucide-react-native/icons/calendar";
import { useState } from "react";
import { Platform, Pressable, View } from "react-native";

import { useControl, useTheme } from "@/lib/theme";
import { Field, useFieldStyle } from "./fields";
import { Sheet } from "./sheet";
import { Text } from "./text";
import { Button } from "./ui";

export type DateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  optional?: boolean;
  min?: string;
  max?: string;
  placeholder?: string;
  /** Without its own label above, for rows of filters. */
  bare?: boolean;
};

/** Calendar days travel as "2026-12-26" and mean the same day everywhere. */
const toDate = (value: string) => new Date(`${value}T12:00:00`);
const toDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** The phone's own date picker. */
export const DateField = ({ label, value, onChange, hint, error, optional, min, max, placeholder = "Choose a date", bare }: DateFieldProps) => {
  const { colors, isDark } = useTheme();
  const fieldStyle = useFieldStyle();
  const ground = useControl();
  const [open, setOpen] = useState(false);
  const limits = { minimumDate: min ? toDate(min) : undefined, maximumDate: max ? toDate(max) : undefined };

  const show = () => {
    if (Platform.OS !== "android") return setOpen(true);
    DateTimePickerAndroid.open({
      mode: "date",
      value: toDate(value || max || today()),
      ...limits,
      onChange: (event, date) => {
        if (event.type === "set" && date) onChange(toDay(date));
        if (event.type === "neutralButtonPressed") onChange("");
      },
      ...(optional && value ? { neutralButton: { label: "Clear" } } : {}),
    });
  };

  const control = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ? day(value) : "not chosen"}`}
      onPress={show}
      style={[fieldStyle({ error: Boolean(error) }), { flexDirection: "row", alignItems: "center", gap: 8 }, bare && { minHeight: 40, borderRadius: 20, borderWidth: 0, paddingHorizontal: 16, backgroundColor: ground }]}
    >
      <Text numberOfLines={1} size={bare ? "sm" : "md"} tone={value ? "text" : "muted"} style={bare ? undefined : { flex: 1 }}>
        {value ? day(value) : placeholder}
      </Text>
      <Calendar size={bare ? 15 : 17} color={colors.muted} strokeWidth={1.5} />
    </Pressable>
  );
  return (
    <>
      {bare ? control : <Field {...{ label, hint, error, optional }}>{control}</Field>}
      {open && (
        <Sheet
          title={label}
          onClose={() => setOpen(false)}
          footer={
            <>
              {optional && value ? (
                <Button
                  variant="secondary"
                  onPress={() => {
                    onChange("");
                    setOpen(false);
                  }}
                >
                  Clear
                </Button>
              ) : null}
              <Button onPress={() => setOpen(false)}>Done</Button>
            </>
          }
        >
          <View style={{ alignItems: "center" }}>
            <DateTimePicker mode="date" display="inline" value={toDate(value || max || today())} {...limits} themeVariant={isDark ? "dark" : "light"} accentColor={colors.accent} onChange={(_, date) => date && onChange(toDay(date))} />
          </View>
        </Sheet>
      )}
    </>
  );
};

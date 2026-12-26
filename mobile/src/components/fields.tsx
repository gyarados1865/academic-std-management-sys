import ChevronDown from "lucide-react-native/icons/chevron-down";
import Check from "lucide-react-native/icons/check";
import Search from "lucide-react-native/icons/search";
import type { Choice } from "@shared/resources";
import { type ReactNode, useState } from "react";
import { FlatList, Pressable, TextInput, type TextInputProps, View } from "react-native";

import { useColors, useControl } from "@/lib/theme";
import { Sheet } from "./sheet";
import { Text, fonts } from "./text";

type FieldProps = { label: string; hint?: string; error?: string; optional?: boolean };

export const Field = ({ label, hint, error, optional, children }: FieldProps & { children: ReactNode }) => (
  <View>
    <Text size="sm" tone="text2" style={{ marginBottom: 6, marginLeft: 2 }}>
      {label}
      {optional && (
        <Text size="sm" tone="muted">
          {"  "}Optional
        </Text>
      )}
    </Text>
    {children}
    {(error || hint) && (
      <Text size="sm" tone={error ? "danger" : "muted"} accessibilityLiveRegion={error ? "polite" : "none"} style={{ marginTop: 6, marginLeft: 2 }}>
        {error || hint}
      </Text>
    )}
  </View>
);

export const useFieldStyle = () => {
  const colors = useColors();
  const control = useControl();
  return (state: { focused?: boolean; error?: boolean } = {}) => ({
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: state.error ? colors.absent : state.focused ? colors.accent : "transparent",
    backgroundColor: control,
    paddingHorizontal: 14,
  });
};

export type InputProps = FieldProps & Omit<TextInputProps, "style"> & { tnum?: boolean };

export const Input = ({ label, hint, error, optional, tnum, multiline, onFocus, onBlur, ...props }: InputProps) => {
  const colors = useColors();
  const fieldStyle = useFieldStyle();
  const [focused, setFocused] = useState(false);
  return (
    <Field {...{ label, hint, error, optional }}>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error || hint}
        placeholderTextColor={colors.muted}
        cursorColor={colors.accent}
        selectionColor={colors.accent}
        multiline={multiline}
        {...props}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          fieldStyle({ focused, error: Boolean(error) }),
          { color: colors.text, fontFamily: fonts.sans, fontSize: 16, outlineWidth: 0 },
          tnum && { fontVariant: ["tabular-nums"] },
          multiline && { minHeight: 96, paddingVertical: 12, textAlignVertical: "top" },
        ]}
      />
    </Field>
  );
};

export const SearchBox = ({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) => {
  const colors = useColors();
  const fieldStyle = useFieldStyle();
  return (
    <View style={[fieldStyle(), { borderRadius: 24, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 10 }]}>
      <Search size={17} color={colors.muted} strokeWidth={1.5} />
      <TextInput
        accessibilityLabel="Search"
        accessibilityHint={placeholder}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        cursorColor={colors.accent}
        value={value}
        onChangeText={onChange}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
        style={{ flex: 1, height: 44, color: colors.text, fontFamily: fonts.sans, fontSize: 15, outlineWidth: 0 }}
      />
    </View>
  );
};

/** The choices themselves, with a search box once there are many. */
const Choices = ({ title, value, choices, onChange, onClose }: { title: string; value: string; choices: Choice[]; onChange: (value: string) => void; onClose: () => void }) => {
  const colors = useColors();
  const [search, setSearch] = useState("");
  const shown = search ? choices.filter(([, text]) => text.toLowerCase().includes(search.trim().toLowerCase())) : choices;
  return (
    <Sheet title={title} onClose={onClose} fixed>
      {choices.length > 10 && <SearchBox value={search} onChange={setSearch} placeholder="Search" />}
      <FlatList
        data={shown}
        keyExtractor={([key]) => key}
        keyboardShouldPersistTaps="handled"
        style={{ flexShrink: 1, marginHorizontal: -12, marginTop: 8 }}
        ListEmptyComponent={
          <Text tone="muted" style={{ textAlign: "center", paddingVertical: 32 }}>
            {search ? "Nothing matches" : "Nothing to choose from yet"}
          </Text>
        }
        renderItem={({ item: [key, text] }) => (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: key === value }}
            onPress={() => {
              onChange(key);
              onClose();
            }}
            style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, borderRadius: 16, backgroundColor: key === value || pressed ? colors.raised : "transparent" })}
          >
            <Text style={{ flex: 1 }}>{text}</Text>
            {key === value && <Check size={18} color={colors.text} strokeWidth={2} />}
          </Pressable>
        )}
      />
    </Sheet>
  );
};

type SelectProps = FieldProps & { value: string; choices: Choice[]; onChange: (value: string) => void; placeholder?: string };

export const Select = ({ label, hint, error, optional, value, choices, onChange, placeholder = "Choose" }: SelectProps) => {
  const colors = useColors();
  const fieldStyle = useFieldStyle();
  const [open, setOpen] = useState(false);
  const chosen = choices.find(([key]) => key === value)?.[1];
  const list: Choice[] = optional ? [["", "None"], ...choices] : choices;
  return (
    <Field {...{ label, hint, error, optional }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${chosen ?? "not chosen"}`}
        onPress={() => setOpen(true)}
        style={[fieldStyle({ error: Boolean(error) }), { flexDirection: "row", alignItems: "center", gap: 8 }]}
      >
        <Text numberOfLines={1} tone={chosen ? "text" : "muted"} style={{ flex: 1 }}>
          {chosen ?? placeholder}
        </Text>
        <ChevronDown size={17} color={colors.muted} strokeWidth={1.5} />
      </Pressable>
      {open && <Choices title={label} value={value} choices={list} onChange={onChange} onClose={() => setOpen(false)} />}
    </Field>
  );
};

/** A compact filter: "Department" until something is chosen, then what was chosen. */
export const Filter = ({ label, value, choices, onChange, all = `${label}: all` }: { label: string; value: string; choices: Choice[]; onChange: (value: string) => void; all?: string | null }) => {
  const colors = useColors();
  const control = useControl();
  const [open, setOpen] = useState(false);
  const chosen = value ? choices.find(([key]) => key === value)?.[1] : undefined;
  const active = Boolean(chosen) && all !== null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${chosen ?? "all"}`}
        onPress={() => setOpen(true)}
        hitSlop={{ top: 4, bottom: 4 }}
        style={({ pressed }) => ({ height: 40, maxWidth: 220, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 16, paddingRight: 12, borderRadius: 20, backgroundColor: active ? (pressed ? colors.pillPressed : colors.pill) : pressed ? colors.bar : control })}
      >
        <Text size="sm" medium={active} numberOfLines={1} tone={chosen ? "text" : "text2"} style={[{ flexShrink: 1 }, active && { color: colors.onPill }]}>
          {chosen ?? label}
        </Text>
        <ChevronDown size={15} color={active ? colors.onPill : colors.muted} strokeWidth={1.75} />
      </Pressable>
      {open && <Choices title={label} value={value} choices={all === null ? choices : [["", all], ...choices]} onChange={onChange} onClose={() => setOpen(false)} />}
    </>
  );
};

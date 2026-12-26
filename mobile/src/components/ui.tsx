import Check from "lucide-react-native/icons/check";
import type { LucideIcon } from "lucide-react-native";
import type { DrawingName } from "@shared/drawings";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, type PressableProps, RefreshControl, ScrollView, type StyleProp, View, type ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import { OnCard, useColors, useControl } from "@/lib/theme";
import { Drawing } from "./drawing";
import { useGlide } from "./motion";
import { Text } from "./text";

// --- Buttons

type ButtonProps = {
  children: string;
  onPress: () => unknown;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  busy?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  /** For a button inside a row, next to other things. */
  small?: boolean;
  label?: string;
  style?: StyleProp<ViewStyle>;
};

export const Button = ({ children, onPress, variant = "primary", busy, disabled, icon: Icon, small, label, style }: ButtonProps) => {
  const colors = useColors();
  const control = useControl();
  const primary = variant === "primary";
  const ink = primary ? colors.onPill : variant === "danger" ? colors.danger : variant === "quiet" ? colors.text2 : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled || busy), busy }}
      disabled={disabled || busy}
      hitSlop={small ? { top: 3, bottom: 3 } : undefined}
      onPress={() => void onPress()}
      style={({ pressed }) => [
        {
          minHeight: small ? 40 : 48,
          borderRadius: 24,
          paddingHorizontal: small ? 16 : 22,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: disabled ? 0.5 : 1,
          backgroundColor: primary ? (pressed ? colors.pillPressed : colors.pill) : pressed ? colors.bar : variant === "quiet" ? "transparent" : control,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={ink} /> : Icon && <Icon size={17} color={ink} strokeWidth={1.75} />}
      <Text medium numberOfLines={small ? 1 : undefined} style={[{ color: ink, textAlign: "center", flexShrink: 1 }, small && { fontSize: 14, lineHeight: 20 }]}>
        {children}
      </Text>
    </Pressable>
  );
};

export const IconButton = ({ label, icon: Icon, onPress, color, filled }: { label: string; icon: LucideIcon; onPress: () => void; color?: string; /** On its own round ground. */ filled?: boolean }) => {
  const colors = useColors();
  const control = useControl();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colors.bar : filled ? control : "transparent" })}
    >
      <Icon size={filled ? 19 : 21} color={color ?? (filled ? colors.text : colors.text2)} strokeWidth={1.6} />
    </Pressable>
  );
};

/** A small word in the header that does something, like "Add". */
export const HeaderButton = ({ children, onPress }: { children: string; onPress: () => void }) => {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ minHeight: 40, justifyContent: "center", paddingHorizontal: 16, borderRadius: 20, backgroundColor: pressed ? colors.bar : colors.card })}>
      <Text medium style={{ fontSize: 14, lineHeight: 20 }}>
        {children}
      </Text>
    </Pressable>
  );
};

// --- Surfaces

export const Card = ({ children, style, flush }: { children: ReactNode; style?: StyleProp<ViewStyle>; flush?: boolean }) => {
  const colors = useColors();
  return (
    <OnCard value>
      <View style={[{ backgroundColor: colors.card, borderRadius: 24, padding: flush ? 0 : 18, overflow: flush ? "hidden" : undefined }, style]}>{children}</View>
    </OnCard>
  );
};

/** Titled part of a page, like "Password" on the account page. */
export const Section = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <Card style={{ gap: 16 }}>
    <View>
      <Text medium size="lg" accessibilityRole="header">
        {title}
      </Text>
      {note && (
        <Text size="sm" tone="text2">
          {note}
        </Text>
      )}
    </View>
    {children}
  </Card>
);

/** A row that opens something. */
export const Row = ({ children, style, last, ...props }: Omit<PressableProps, "style" | "children"> & { children: ReactNode; style?: StyleProp<ViewStyle>; last?: boolean }) => {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={({ pressed }) => [
        { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingVertical: 8, borderBottomWidth: last ? 0 : 1, borderColor: colors.rule, backgroundColor: pressed ? colors.raised : "transparent" },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
};

/** A scrolling page that can be pulled down to refresh. */
export const Page = ({ children, refresh, refreshing }: { children: ReactNode; refresh?: () => unknown; refreshing?: boolean }) => {
  const colors = useColors();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.page }}
      contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 28, gap: 12, width: "100%", maxWidth: 760, alignSelf: "center" }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={refresh && <RefreshControl refreshing={Boolean(refreshing)} onRefresh={() => void refresh()} colors={[colors.accent]} tintColor={colors.muted} progressBackgroundColor={colors.card} />}
    >
      {children}
    </ScrollView>
  );
};

/** One item of a long list, drawn so the whole list looks like a single card. */
export const Slab = ({ index, last, faded, children }: { index: number; last: boolean; faded?: boolean; children: ReactNode }) => {
  const colors = useColors();
  const [top, bottom] = [index ? 0 : 24, last ? 24 : 0];
  return (
    <OnCard value>
      <View
        style={{
          backgroundColor: colors.card,
          borderTopLeftRadius: top,
          borderTopRightRadius: top,
          borderBottomLeftRadius: bottom,
          borderBottomRightRadius: bottom,
          overflow: "hidden",
          opacity: faded ? 0.6 : 1,
        }}
      >
        {children}
      </View>
    </OnCard>
  );
};

// --- Messages

export const Notice = ({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "info" }) => {
  const colors = useColors();
  const isError = tone === "error";
  return (
    <View
      accessibilityRole={isError ? "alert" : undefined}
      accessibilityLiveRegion="polite"
      style={{ borderRadius: 16, backgroundColor: isError ? colors.absentSoft : colors.accentSoft, paddingHorizontal: 16, paddingVertical: 12 }}
    >
      <Text size="sm" tone={isError ? "danger" : "text"}>
        {children}
      </Text>
    </View>
  );
};

export const Empty = ({ title, children, action, drawing }: { title: string; children?: ReactNode; action?: ReactNode; drawing?: DrawingName }) => (
  <View style={{ alignItems: "center", paddingHorizontal: 24, paddingVertical: drawing ? 24 : 48 }}>
    {drawing && (
      <View style={{ marginBottom: 20 }}>
        <Drawing name={drawing} width={190} />
      </View>
    )}
    <Text medium style={{ textAlign: "center" }}>
      {title}
    </Text>
    {children && (
      <Text size="sm" tone="text2" style={{ textAlign: "center", marginTop: 4, maxWidth: 340 }}>
        {children}
      </Text>
    )}
    {action && <View style={{ marginTop: 20 }}>{action}</View>}
  </View>
);

/** Grey ruled lines where rows will be. It does not pulse. */
export const Loading = ({ rows = 6 }: { rows?: number }) => {
  const colors = useColors();
  return (
    <View accessibilityLabel="Loading" style={{ paddingHorizontal: 18 }}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={{ height: 52, flexDirection: "row", alignItems: "center", gap: 24, borderTopWidth: index ? 1 : 0, borderColor: colors.line }}>
          <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.bar, opacity: 0.6, width: `${44 - (index % 3) * 8}%` }} />
          <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.bar, opacity: 0.6, width: "20%" }} />
        </View>
      ))}
    </View>
  );
};

export const Failed = ({ error, retry }: { error: Error; retry: () => unknown }) => (
  <Empty
    drawing="plane"
    title="This didn't load"
    action={
      <Button variant="secondary" onPress={retry}>
        Try again
      </Button>
    }
  >
    {error.message}
  </Empty>
);

export type Tone = "green" | "red" | "amber" | "grey";

export const StatusDot = ({ tone, children }: { tone: Tone; children: ReactNode }) => {
  const colors = useColors();
  const color = { green: colors.good, red: colors.absent, amber: colors.late, grey: colors.muted }[tone];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <Text size="sm">{children}</Text>
    </View>
  );
};

// --- Choices

/** A few choices side by side. The highlight slides to the one that is chosen. */
export const Segmented = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) => {
  const colors = useColors();
  const control = useControl();
  const { highlight, measure } = useGlide(value);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", alignSelf: "flex-start", padding: 3, borderRadius: 21, backgroundColor: control }}>
      <Animated.View style={[{ position: "absolute", top: 3, bottom: 3, left: 0, borderRadius: 18, backgroundColor: colors.pill }, highlight]} />
      {options.map(([key, text]) => {
        const checked = value === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => onChange(key)}
            onLayout={measure(key)}
            style={{ height: 36, justifyContent: "center", paddingHorizontal: 14 }}
          >
            <Text size="sm" medium style={{ color: checked ? colors.onPill : colors.text2 }}>
              {text}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

export const Checkbox = ({ label, note, picture, checked, onChange }: { label: string; note?: string; picture?: ReactNode; checked: boolean; onChange: (checked: boolean) => void }) => {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => onChange(!checked)} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: checked ? 0 : 1.5, borderColor: colors.muted, backgroundColor: checked ? colors.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
        {checked && <Check size={14} color={colors.onAccent} strokeWidth={3} />}
      </View>
      {picture}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1}>{label}</Text>
        {note && (
          <Text size="sm" tnum tone="muted" numberOfLines={1}>
            {note}
          </Text>
        )}
      </View>
    </Pressable>
  );
};

/** Label on the left, value on the right. Empty values are left out. */
export const Facts = ({ items }: { items: [string, ReactNode][] }) => {
  const colors = useColors();
  const shown = items.filter(([, value]) => value !== null && value !== undefined && value !== "");
  return (
    <View>
      {shown.map(([label, value], index) => (
        <View key={label} style={{ flexDirection: "row", gap: 16, paddingVertical: 9, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
          <Text size="sm" tone="muted" style={{ width: 116 }}>
            {label}
          </Text>
          <View style={{ flex: 1 }}>{typeof value === "string" || typeof value === "number" ? <Text size="sm">{value}</Text> : value}</View>
        </View>
      ))}
    </View>
  );
};

import Check from "lucide-react-native/icons/check";
import type { LucideIcon } from "lucide-react-native";
import type { DrawingName } from "@shared/drawings";
import { type ReactNode, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, type PressableProps, RefreshControl, ScrollView, type StyleProp, View, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { useColors } from "@/lib/theme";
import { Drawing } from "./drawing";
import { glide } from "./motion";
import { Text } from "./text";

// --- Buttons

type ButtonProps = {
  children: string;
  onPress: () => unknown;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  busy?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
};

export const Button = ({ children, onPress, variant = "primary", busy, disabled, icon: Icon, style }: ButtonProps) => {
  const colors = useColors();
  const primary = variant === "primary";
  const ink = primary ? colors.onAccent : variant === "danger" ? colors.danger : variant === "quiet" ? colors.accentText : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled || busy), busy }}
      disabled={disabled || busy}
      onPress={() => void onPress()}
      style={({ pressed }) => [
        {
          minHeight: 46,
          borderRadius: 10,
          paddingHorizontal: variant === "quiet" ? 12 : 18,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: disabled ? 0.5 : 1,
          borderWidth: primary || variant === "quiet" ? 0 : 1,
          borderColor: colors.line,
          backgroundColor: primary ? (pressed ? colors.accentPressed : colors.accent) : pressed ? colors.raised : variant === "quiet" ? "transparent" : colors.card,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={ink} /> : Icon && <Icon size={17} color={ink} strokeWidth={1.75} />}
      <Text medium style={{ color: ink, textAlign: "center", flexShrink: 1 }}>
        {children}
      </Text>
    </Pressable>
  );
};

export const IconButton = ({ label, icon: Icon, onPress, color }: { label: string; icon: LucideIcon; onPress: () => void; color?: string }) => {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colors.raised : "transparent" })}
    >
      <Icon size={21} color={color ?? colors.text2} strokeWidth={1.5} />
    </Pressable>
  );
};

/** A small word in the header that does something, like "Add". */
export const HeaderButton = ({ children, onPress }: { children: string; onPress: () => void }) => {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ minHeight: 40, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, backgroundColor: pressed ? colors.raised : "transparent" })}>
      <Text medium tone="accentText">
        {children}
      </Text>
    </Pressable>
  );
};

// --- Surfaces

export const Card = ({ children, style, flush }: { children: ReactNode; style?: StyleProp<ViewStyle>; flush?: boolean }) => {
  const colors = useColors();
  return <View style={[{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: flush ? 0 : 16, overflow: flush ? "hidden" : undefined }, style]}>{children}</View>;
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
        { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: last ? 0 : 1, borderColor: colors.rule, backgroundColor: pressed ? colors.raised : "transparent" },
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
      contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12, width: "100%", maxWidth: 760, alignSelf: "center" }}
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
  const [top, bottom] = [index ? 0 : 16, last ? 16 : 0];
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderColor: colors.line,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderTopWidth: index ? 0 : 1,
        borderBottomWidth: last ? 1 : 0,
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
      style={{ borderRadius: 10, borderWidth: 1, borderColor: isError ? colors.margin : colors.rule, backgroundColor: isError ? colors.absentSoft : colors.accentSoft, paddingHorizontal: 12, paddingVertical: 10 }}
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
    <View accessibilityLabel="Loading" style={{ paddingHorizontal: 16 }}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={{ height: 52, flexDirection: "row", alignItems: "center", gap: 24, borderTopWidth: index ? 1 : 0, borderColor: colors.line }}>
          <View style={{ height: 12, borderRadius: 4, backgroundColor: colors.raised, width: `${44 - (index % 3) * 8}%` }} />
          <View style={{ height: 12, borderRadius: 4, backgroundColor: colors.raised, width: "20%" }} />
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

export const StatusDot = ({ tone, children }: { tone: "green" | "red" | "amber" | "grey"; children: ReactNode }) => {
  const colors = useColors();
  const color = { green: colors.present, red: colors.absent, amber: colors.late, grey: colors.muted }[tone];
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
  const [spots, setSpots] = useState<Partial<Record<T, { x: number; width: number }>>>({});
  const spot = spots[value];
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    if (!spot) return;
    x.value = placed ? withTiming(spot.x, glide()) : spot.x;
    width.value = placed ? withTiming(spot.width, glide()) : spot.width;
    if (!placed) setPlaced(true);
  }, [spot, placed, x, width]);
  const highlight = useAnimatedStyle(() => ({ width: width.value, transform: [{ translateX: x.value }] }));

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", alignSelf: "flex-start", gap: 2, padding: 3, borderRadius: 10, backgroundColor: colors.raised }}>
      <Animated.View style={[{ position: "absolute", top: 3, bottom: 3, left: 0, borderRadius: 7, borderWidth: placed ? 1 : 0, borderColor: colors.line, backgroundColor: colors.card }, highlight]} />
      {options.map(([key, text]) => {
        const checked = value === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => onChange(key)}
            onLayout={({ nativeEvent: { layout } }) => setSpots((all) => ({ ...all, [key]: { x: layout.x, width: layout.width } }))}
            style={{ height: 34, justifyContent: "center", paddingHorizontal: 12 }}
          >
            <Text size="sm" medium={checked} tone={checked ? "text" : "text2"}>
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
      <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: checked ? 0 : 1.5, borderColor: colors.muted, backgroundColor: checked ? colors.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
        {checked && <Check size={14} color={colors.onAccent} strokeWidth={3} />}
      </View>
      {picture}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1}>{label}</Text>
        {note && (
          <Text size="xs" mono tone="muted" numberOfLines={1}>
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

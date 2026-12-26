import { type Href, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Glow } from "./glow";
import { Text } from "./text";

/** Pastels with a light in one corner. They are the same in both themes, so their text is always dark. */
const tones = {
  violet: { ground: "#dfe5ff", light: { x: 88, y: 6, reachX: 62, reachY: 70, color: "#8b7dff" } },
  peach: { ground: "#ffeedb", light: { x: 88, y: 6, reachX: 62, reachY: 70, color: "#ffab4f" } },
  lime: { ground: "#eefcd0", light: { x: 0, y: 40, reachX: 48, reachY: 128, color: "#c9f25a" } },
};
type Tone = keyof typeof tones;
const INK = "#17181a";

const Surface = ({ tone }: { tone: Tone }) => <Glow stops={[tones[tone].ground]} lights={[tones[tone].light]} />;

export const Tiles = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: "row", gap: 10 }}>{children}</View>;

/** A pastel square that leads somewhere. */
export const Tile = ({ to, tone, icon: Icon, title, children }: { to: Href; tone: Tone; icon: LucideIcon; title: string; children: string }) => {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${children}`}
      onPress={() => router.navigate(to)}
      style={({ pressed }) => ({ flex: 1, minHeight: 148, borderRadius: 20, overflow: "hidden", padding: 14, opacity: pressed ? 0.85 : 1 })}
    >
      <Surface tone={tone} />
      <View style={{ width: 44, height: 44, borderRadius: 22, marginBottom: "auto", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0, 0, 0, 0.08)" }}>
        <Icon size={20} color={INK} strokeWidth={1.6} />
      </View>
      <Text medium size="lg" style={{ marginTop: 14, color: INK }}>
        {title}
      </Text>
      <Text size="sm" style={{ color: INK }}>
        {children}
      </Text>
    </Pressable>
  );
};

/** The same, as one wide row for the thing to do next. */
export const WideTile = ({ to, tone, icon: Icon, title, children }: { to?: Href; tone: Tone; icon: LucideIcon; title: string; children: string }) => {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole={to ? "button" : undefined}
      accessibilityLabel={`${title}. ${children}`}
      disabled={!to}
      onPress={() => to && router.navigate(to)}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 20, overflow: "hidden", padding: 12, opacity: pressed ? 0.85 : 1 })}
    >
      <Surface tone={tone} />
      <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0, 0, 0, 0.08)" }}>
        <Icon size={20} color={INK} strokeWidth={1.6} />
      </View>
      <View style={{ flex: 1 }}>
        <Text medium style={{ color: INK }}>
          {title}
        </Text>
        <Text size="sm" style={{ color: INK }}>
          {children}
        </Text>
      </View>
      {to && <ArrowRight size={18} color={INK} strokeWidth={1.75} />}
    </Pressable>
  );
};

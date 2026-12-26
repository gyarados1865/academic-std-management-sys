import { type Href, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { useColors } from "@/lib/theme";
import { Text } from "./text";

/** The top of a card: what it holds, and a way to the rest of it. */
export const CardHead = ({ title, note, to, link = "See all", children }: { title: string; note?: string; to?: Href; link?: string; children?: ReactNode }) => {
  const router = useRouter();
  return (
    <View style={{ minHeight: 32, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 }}>
      <View style={{ flex: 1 }}>
        <Text medium accessibilityRole="header" style={{ fontSize: 16 }}>
          {title}
        </Text>
        {note && (
          <Text size="sm" tone="muted">
            {note}
          </Text>
        )}
      </View>
      {to && (
        <Pressable accessibilityRole="link" accessibilityLabel={`${link}: ${title}`} onPress={() => router.navigate(to)} hitSlop={12}>
          <Text medium tone="accentText" style={{ fontSize: 14 }}>
            {link}
          </Text>
        </Pressable>
      )}
      {children}
    </View>
  );
};

type LineProps = { onPress?: () => void; lead?: ReactNode; icon?: LucideIcon; title: string; note?: string; value?: string; valueNote?: ReactNode; bad?: boolean };

/** One line of a list: a round picture or icon, two lines of text, and a figure with its note on the right. */
export const Line = ({ onPress, lead, icon: Icon, title, note, value, valueNote, bad }: LineProps) => {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 16, backgroundColor: pressed ? colors.raised : "transparent" })}
    >
      {Icon ? (
        <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised }}>
          <Icon size={18} color={colors.text} strokeWidth={1.6} />
        </View>
      ) : (
        lead
      )}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1}>{title}</Text>
        {note && (
          <Text size="sm" tone="muted" numberOfLines={1}>
            {note}
          </Text>
        )}
      </View>
      {(value !== undefined || valueNote) && (
        <View style={{ alignItems: "flex-end" }}>
          {value !== undefined && (
            <Text medium tnum tone={bad ? "danger" : "text"}>
              {value}
            </Text>
          )}
          {typeof valueNote === "string" ? (
            <Text size="sm" tone="muted">
              {valueNote}
            </Text>
          ) : (
            valueNote
          )}
        </View>
      )}
    </Pressable>
  );
};

/** Said in a card that has nothing to show yet. */
export const Quiet = ({ children }: { children: string }) => (
  <Text size="sm" tone="muted" style={{ textAlign: "center", paddingVertical: 28 }}>
    {children}
  </Text>
);

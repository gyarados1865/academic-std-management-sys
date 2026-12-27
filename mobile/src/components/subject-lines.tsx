import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { useColors } from "@/lib/theme";
import { Meter } from "./motion";
import { Text } from "./text";

type Props = { onPress?: () => void; lead?: ReactNode; title: string; note: string; more?: string | null; rate: number | null; minimum: number; marks?: { marks: number; totalMarks: number; grade: string; failed: boolean } | null; first: boolean; delay?: number };

/** One subject of a student, or one student of a subject: attendance as a bar, and the result. */
export const MarkLine = ({ onPress, lead, title, note, more, rate, minimum, marks, first, delay }: Props) => {
  const colors = useColors();
  const short = rate !== null && rate < minimum;
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={[title, note, rate === null ? "no attendance yet" : `${rate}% attendance${short ? ", below minimum" : ""}`, marks ? `${marks.marks} of ${marks.totalMarks}, grade ${marks.grade}` : "no result yet"].join(", ")}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({ marginHorizontal: -8, paddingHorizontal: 8, borderRadius: pressed ? 16 : 0, backgroundColor: pressed ? colors.raised : "transparent" })}
    >
      <View style={{ paddingVertical: 11, borderTopWidth: first ? 0 : 1, borderColor: colors.rule }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {lead}
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1}>{title}</Text>
            <Text size="sm" tone="muted" numberOfLines={1}>
              {note}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text medium tnum tone={marks?.failed ? "danger" : marks ? "text" : "muted"}>
              {marks?.grade ?? "–"}
            </Text>
            <Text size="sm" tnum tone="muted">
              {marks ? `${marks.marks} / ${marks.totalMarks}` : "No result"}
            </Text>
          </View>
        </View>
        {rate !== null && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 }}>
            <Meter value={rate} color={short ? colors.absent : colors.accent} minimum={minimum} delay={delay} style={{ flex: 1 }} />
            <Text size="sm" tnum tone={short ? "danger" : "text2"} style={{ width: 52, textAlign: "right" }}>
              {rate}%
            </Text>
          </View>
        )}
        {more ? (
          <Text size="sm" tone="muted" style={{ marginTop: 4 }}>
            {more}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
};

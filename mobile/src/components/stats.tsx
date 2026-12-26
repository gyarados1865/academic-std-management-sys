import { number } from "@shared/format";
import type { Analytics } from "@shared/types";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import { useColors } from "@/lib/theme";
import { Avatar } from "./avatar";
import { Drawing } from "./drawing";
import { Meter, useCount } from "./motion";
import { Text } from "./text";
import { Card, Row } from "./ui";

const Count = ({ value, unit }: { value: number; unit: string }) => `${number(useCount(value, Number.isInteger(value) ? 0 : 1))}${unit}`;

/** A number that counts up, what it is, and what it compares to. */
export const Stat = ({ label, value, unit = "", children }: { label: string; value: number | null; unit?: string; children?: ReactNode }) => (
  <Card style={{ flexGrow: 1, flexBasis: "45%", padding: 14 }}>
    <Text size="sm" tone="text2">
      {label}
    </Text>
    <Text size="stat" medium style={{ marginTop: 6, fontVariant: ["tabular-nums"] }}>
      {value === null ? "–" : <Count value={value} unit={unit} />}
    </Text>
    {children ? (
      <Text size="sm" tone="muted" style={{ marginTop: 2 }}>
        {children}
      </Text>
    ) : null}
  </Card>
);

export const StatGrid = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{children}</View>;

/** "+2.1 points", in green or red. */
export const Change = ({ now, before }: { now: number | null; before: number | null }) => {
  if (now === null || before === null) return null;
  const change = Math.round((now - before) * 10) / 10;
  if (change === 0) return "No change";
  return (
    <Text size="sm" tone={change > 0 ? "good" : "danger"}>
      {change > 0 ? "+" : "−"}
      {Math.abs(change)} points
    </Text>
  );
};

/** Students whose attendance is under the account's own minimum, worst first. */
export const BelowMinimum = ({ data, limit = 20 }: { data: Analytics; limit?: number }) => {
  const router = useRouter();
  const colors = useColors();
  const { total, students } = data.attendance.belowMinimum;
  const shown = students.slice(0, limit);
  return (
    <Card flush>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: total ? 1 : 0, borderColor: colors.rule }}>
        <Text medium accessibilityRole="header" style={{ flex: 1 }}>
          Below {data.minimumAttendance}% attendance
        </Text>
        {total > 0 && (
          <Text size="sm" mono tone="muted">
            {number(total)}
          </Text>
        )}
      </View>
      {total === 0 && (
        <View style={{ alignItems: "center", gap: 12, paddingBottom: 28 }}>
          <Drawing name="graduate" width={150} />
          <Text size="sm" tone="muted">
            {data.attendance.total ? "Everyone is above the minimum" : "No attendance in this period"}
          </Text>
        </View>
      )}
      {shown.map(({ rate, recent, ...student }, index) => (
        <Row
          key={student.id}
          last={index === shown.length - 1 && total <= limit}
          accessibilityLabel={`${student.name}, ${rate}%`}
          onPress={() => router.push(`/students/${student.id}`)}
          style={{ minHeight: 60 }}
        >
          <Avatar person={student} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1}>{student.name}</Text>
            <Text size="xs" mono tone="muted" numberOfLines={1}>
              {student.registrationNumber}
            </Text>
          </View>
          <Meter value={rate} color={colors.absent} minimum={data.minimumAttendance} delay={index * 40} style={{ width: 56 }} />
          <Text size="sm" mono style={{ width: 48, textAlign: "right" }}>
            {rate}%
          </Text>
        </Row>
      ))}
      {total > limit && (
        <Row last onPress={() => router.push("/analytics")}>
          <Text tone="accentText">See all {total}</Text>
        </Row>
      )}
    </Card>
  );
};

import { number, plural } from "@shared/format";
import type { Analytics } from "@shared/types";
import { type Href, useRouter } from "expo-router";
import { type ReactNode, useState } from "react";
import { View } from "react-native";

import { useColors } from "@/lib/theme";
import { Avatar } from "./avatar";
import { CardHead, Line, Quiet } from "./board";
import { Drawing } from "./drawing";
import { Meter, useCount } from "./motion";
import { Text, fonts } from "./text";
import { Button, Card, Row } from "./ui";

/** Counts up to a number. What comes after the decimal point stands back a little. */
export const BigNumber = ({ value, unit = "", size = "stat", color, quiet }: { value: number | null; unit?: string; size?: "stat" | "hero"; color?: string; quiet?: string }) => {
  const colors = useColors();
  const shown = useCount(value ?? 0, Number.isInteger(value ?? 0) ? 0 : 1);
  const [whole, part = ""] = value === null ? ["–"] : `${number(shown)}${unit}`.split(/(?=[.%])(.*)/s);
  return (
    <Text size={size} medium numberOfLines={1} style={[{ color: color ?? colors.text }, size === "hero" && { fontFamily: fonts.sansSemibold }]}>
      {whole}
      <Text size={size} medium style={[{ color: quiet ?? colors.muted }, size === "hero" && { fontFamily: fonts.sansSemibold }]}>
        {part}
      </Text>
    </Text>
  );
};

/** A number, what it is, and what it compares to. */
export const Stat = ({ label, value, unit, children }: { label: string; value: number | null; unit?: string; children?: ReactNode }) => (
  <Card style={{ flexGrow: 1, flexBasis: "45%", padding: 16 }}>
    <Text size="sm" tone="text2">
      {label}
    </Text>
    <View style={{ marginTop: 8 }}>
      <BigNumber value={value} unit={unit} />
    </View>
    <Text size="sm" tone="muted" style={{ marginTop: 2 }}>
      {children}
    </Text>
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

const SHORT = 5;
type Someone = Analytics["results"]["top"][number] | Analytics["results"]["failing"]["students"][number];

/** Students in order, each with one figure on the right. */
export const StudentList = <T extends Someone>({ title, note, total, students, empty, figure }: { title: string; note?: string; total?: number; students: T[]; empty: string; figure: (student: T) => { value: string; note?: string; bad?: boolean } }) => {
  const router = useRouter();
  const [all, setAll] = useState(false);
  return (
    <Card>
      <CardHead title={title} note={note}>
        {total ? (
          <Text size="sm" tnum tone="muted">
            {plural(total, "student")}
          </Text>
        ) : null}
      </CardHead>
      {students.length === 0 && <Quiet>{empty}</Quiet>}
      {students.slice(0, all ? undefined : SHORT).map((student) => {
        const { value, note: line, bad } = figure(student);
        return <Line key={student.id} onPress={() => router.push(`/students/${student.id}`)} lead={<Avatar person={{ id: student.id, name: student.name, photoId: student.photoId }} size={40} />} title={student.name} note={student.registrationNumber} value={value} valueNote={line} bad={bad} />;
      })}
      {students.length > SHORT && (
        <Button variant="secondary" style={{ marginTop: 8 }} onPress={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${students.length}`}
        </Button>
      )}
    </Card>
  );
};

/** Students whose attendance is under the minimum of their department, worst first. */
export const BelowMinimum = ({ data, limit = 20, more = "/analytics" }: { data: Analytics; limit?: number; more?: Href }) => {
  const router = useRouter();
  const colors = useColors();
  const { total, students } = data.attendance.belowMinimum;
  const shown = students.slice(0, limit);
  return (
    <Card flush>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingTop: 16, paddingBottom: 8 }}>
        <Text medium accessibilityRole="header" style={{ flex: 1, fontSize: 16 }}>
          {data.minimumAttendance === null ? "Below the minimum attendance" : `Below ${data.minimumAttendance}% attendance`}
        </Text>
        {total > 0 && (
          <Text size="sm" tnum tone="muted">
            {number(total)} {total === 1 ? "student" : "students"}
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
          style={{ minHeight: 62 }}
        >
          <Avatar person={student} size={40} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1}>{student.name}</Text>
            <Text size="xs" tnum tone="muted" numberOfLines={1}>
              {student.registrationNumber}
            </Text>
          </View>
          <Meter value={rate} color={colors.absent} minimum={data.minimumAttendance ?? undefined} delay={index * 40} style={{ width: 56 }} />
          <Text size="sm" tnum style={{ width: 48, textAlign: "right" }}>
            {rate}%
          </Text>
        </Row>
      ))}
      {total > limit && (
        <Row last onPress={() => router.push(more)}>
          <Text tone="accentText">See all {total}</Text>
        </Row>
      )}
    </Card>
  );
};

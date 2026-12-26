import { dayNumber, longDay, shortDay, statusLabel, today, weekday } from "@shared/format";
import { type Marks, STATUSES, defaultSubject, rateWith } from "@shared/marks";
import type { AttendanceStatus, Register, RegisterStudent } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { memo, useEffect, useRef, useState } from "react";
import { Platform, Pressable, View, useWindowDimensions } from "react-native";

import { Avatar } from "@/components/avatar";
import { DateField } from "@/components/date-field";
import { Mark, MarkKey } from "@/components/marks";
import { useDiscard } from "@/components/sheet";
import { SheetScreen } from "@/components/sheet-screen";
import { NoSubjects, NobodyEnrolled, SubjectPicker } from "@/components/subject-picker";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Failed, HeaderButton, Loading, Notice, Page } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useOptions, useSubmit, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

type StudentRowProps = { student: RegisterStudent; status?: AttendanceStatus; past: string[]; minimum: number; drawn: boolean; last: boolean; onMark: (id: string, status: AttendanceStatus) => void };

/** A line of the register: the name, the red margin, and a button for each mark. */
const StudentRow = memo(({ student, status, past, minimum, drawn, last, onMark }: StudentRowProps) => {
  const colors = useColors();
  const rate = rateWith(student, status);
  return (
    <View style={{ minHeight: 64, flexDirection: "row", alignItems: "center", borderBottomWidth: last ? 0 : 1, borderColor: colors.rule, paddingRight: 6 }}>
      <View style={{ flex: 1, alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 10, paddingRight: 6, borderRightWidth: 1, borderColor: colors.margin, marginRight: 6 }}>
        <Avatar person={student} size={30} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1}>{student.name}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <Text size="xs" mono tone="muted" numberOfLines={1} ellipsizeMode="head" style={{ flexShrink: 1, letterSpacing: -0.25 }}>
              {student.registrationNumber}
            </Text>
            {rate !== null && (
              <Text size="xs" mono tone={rate < minimum ? "danger" : "muted"}>
                {rate}%
              </Text>
            )}
          </View>
        </View>
      </View>
      {past.map((day) => (
        <View key={day} accessible accessibilityLabel={student.marks[day] ? `${shortDay(day)}: ${statusLabel[student.marks[day]!]}` : undefined} style={{ width: 40, alignItems: "center", opacity: 0.75 }}>
          {student.marks[day] && <Mark status={student.marks[day]!} size={19} />}
        </View>
      ))}
      <View accessibilityRole="radiogroup" accessibilityLabel={student.name} style={{ flexDirection: "row", gap: 4 }}>
        {STATUSES.map((choice) => {
          const checked = status === choice;
          return (
            <Pressable
              key={choice}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              accessibilityLabel={`${student.name}: ${statusLabel[choice]}`}
              onPress={() => onMark(student.id, choice)}
              style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: checked ? colors.line : "transparent", backgroundColor: checked || pressed ? colors.raised : "transparent", opacity: checked ? 1 : 0.35 })}
            >
              <Mark key={String(checked)} status={choice} drawn={checked && drawn} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

type Guard = (change: () => void) => void;
const direct: Guard = (change) => change();
type SheetProps = { register: Register; controls: (guard: Guard) => React.ReactNode; /** Lets the page around it ask before replacing this register. */ guarding: React.RefObject<Guard> };

const Sheet = ({ register, controls, guarding }: SheetProps) => {
  const { minimumAttendance } = useUser();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const { students, days, date, subject } = register;

  const saved: Marks = Object.fromEntries(students.map(({ id, marks }) => [id, marks[date]]));
  const [changes, setChanges] = useState<Marks>({});
  const touched = useRef(new Set<string>());
  const marks = { ...saved, ...changes };
  const marked = students.filter(({ id }) => marks[id]).length;
  const dirty = students.some(({ id }) => marks[id] !== saved[id]);
  const { guard, dialog } = useDiscard(dirty, "The marks you changed on this register haven't been saved.");
  useEffect(() => {
    guarding.current = guard;
    return () => void (guarding.current = direct);
  });
  // Phones have room for today only. Tablets also show the classes before it.
  const past = days.slice(0, -1).slice(-Math.max(0, Math.min(7, Math.floor((Math.min(width, 1000) - 460) / 40))) || days.length);

  const { submit, busy, message } = useSubmit(async () => {
    const entries = students.flatMap(({ id }) => (marks[id] ? [{ studentId: id, status: marks[id] }] : []));
    await api("/register", { method: "PUT", body: { subjectId: subject.id, date, marks: entries } });
    await queryClient.invalidateQueries();
    setChanges({});
    touched.current.clear();
    if (Platform.OS !== "web") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    toast(`Register saved for ${longDay(date)}`, { saved: true });
  });

  const onMark = useRef((id: string, status: AttendanceStatus) => {
    touched.current.add(id);
    if (Platform.OS !== "web") void Haptics.selectionAsync();
    setChanges((all) => ({ ...all, [id]: status }));
  }).current;
  const markRest = () => {
    const rest = students.filter(({ id }) => !marks[id]);
    rest.forEach(({ id }) => touched.current.add(id));
    setChanges((all) => ({ ...all, ...Object.fromEntries(rest.map(({ id }) => [id, "PRESENT" as const])) }));
  };

  return (
    <>
      <SheetScreen
        students={students}
        extra={changes}
        header={
          <>
            {controls(guard)}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46 }}>
              <View style={{ flex: 1 }}>
                <Text medium accessibilityRole="header">
                  {longDay(date)}
                </Text>
                <Text size="sm" tone="muted">
                  {marked} of {students.length} marked
                </Text>
              </View>
              {marked < students.length && (
                <Button variant="secondary" onPress={markRest}>
                  {marked ? "Rest present" : "All present"}
                </Button>
              )}
            </View>
            {past.length > 0 ? (
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", justifyContent: "flex-end", paddingRight: 9 + 44 * 3 + 8 }}>
                {past.map((day) => (
                  <Text key={day} size="xs" mono tone="muted" style={{ width: 40, textAlign: "center" }}>
                    {`${weekday(day)}\n${dayNumber(day)}`}
                  </Text>
                ))}
              </View>
            ) : (
              <MarkKey />
            )}
          </>
        }
        renderStudent={(student, _, last) => (
          <StudentRow student={student} status={marks[student.id]} past={past} minimum={minimumAttendance} drawn={touched.current.has(student.id)} last={last} onMark={onMark} />
        )}
        footer={
          <>
            {message ? <Notice>{message}</Notice> : null}
            <Button disabled={!dirty} busy={busy} onPress={() => submit()}>
              {busy ? "Saving" : dirty || !marked ? "Save register" : "Saved"}
            </Button>
          </>
        }
      />
      {dialog}
    </>
  );
};

export default function Attendance() {
  const router = useRouter();
  const options = useOptions();
  const [chosen, setSubject] = useState("");
  const [date, setDate] = useState(today);
  // Opened from "Not marked today" on the overview, for one class and today's date.
  const guarding = useRef<Guard>(direct);
  const { subject: asked } = useLocalSearchParams<{ subject?: string }>();
  useEffect(() => {
    if (!asked) return;
    guarding.current(() => {
      setSubject(asked);
      setDate(today());
    });
    router.setParams({ subject: undefined });
  }, [asked, router]);
  const known = options.data?.subjects.some(({ id }) => id === chosen);
  const subjectId = known ? chosen : defaultSubject(options.data);

  const register = useQuery({
    queryKey: ["register", subjectId, date],
    queryFn: () => api<{ data: Register }>("/register", { query: { subjectId, date } }).then(({ data }) => data),
    enabled: Boolean(subjectId),
  });

  const controls = (guard: Guard) =>
    options.data && (
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 3 }}>
          <SubjectPicker options={options.data} value={subjectId} onChange={(id) => guard(() => setSubject(id))} />
        </View>
        <View style={{ flex: 2 }}>
          <DateField label="Date" value={date} max={today()} onChange={(value) => value && guard(() => setDate(value))} />
        </View>
      </View>
    );

  return (
    <View style={{ flex: 1 }}>
      <Tabs.Screen options={{ headerRight: () => <HeaderButton onPress={() => router.push("/records/attendances")}>Records</HeaderButton> }} />
      {register.data && register.data.students.length > 0 ? (
        <Sheet key={`${subjectId} ${date}`} register={register.data} controls={controls} guarding={guarding} />
      ) : (
        <Page refresh={() => Promise.all([options.refetch(), subjectId && register.refetch()])} refreshing={register.isRefetching}>
          {options.error && !options.data ? (
            <Failed error={options.error} retry={options.refetch} />
          ) : !options.data ? (
            <Loading />
          ) : options.data.subjects.length === 0 ? (
            <NoSubjects />
          ) : (
            <>
              {controls(direct)}
              {register.isPending ? <Loading rows={9} /> : register.error ? <Failed error={register.error} retry={register.refetch} /> : <NobodyEnrolled />}
            </>
          )}
        </Page>
      )}
    </View>
  );
}

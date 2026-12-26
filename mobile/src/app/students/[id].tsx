import { day, gradeLabel, monthOf, percent, sentence, shortDay, statusLabel } from "@shared/format";
import { attendanceRate, averageOf } from "@shared/marks";
import { resources } from "@shared/resources";
import type { AttendanceStatus, Grade, Id, Row } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { PhotoButton } from "@/components/avatar";
import { BarList } from "@/components/charts";
import { Mark } from "@/components/marks";
import { RecordForm } from "@/components/record-form";
import { DeleteRecord } from "@/components/records";
import { Stat, StatGrid } from "@/components/stats";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Card, Facts, Failed, HeaderButton, Loading, Page, StatusDot } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useUser } from "@/lib/hooks";
import { deletePhoto, uploadPhoto } from "@/lib/photo";
import { useColors } from "@/lib/theme";

type Subject = { id: Id; name: string; code: string };
type Detail = Row & {
  name: string;
  photoId: string | null;
  registrationNumber: string;
  department: { name: string };
  enrollments: { id: Id; status: string; subject: Subject }[];
  attendances: { id: Id; date: string; status: AttendanceStatus; subjectId: Id }[];
  results: { id: Id; marks: number; totalMarks: number; grade: Grade; remarks: string | null; subject: Subject }[];
};

/** Entries by month, newest month first, in the order they arrive. */
const byMonth = (entries: Detail["attendances"]) => {
  const months = new Map<string, Detail["attendances"]>();
  for (const entry of entries) {
    const key = entry.date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), entry]);
  }
  return [...months];
};

export default function Student() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useColors();
  const { minimumAttendance } = useUser();
  const toast = useToast();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const query = useQuery({
    queryKey: ["student", id],
    queryFn: () => api<{ data: Detail }>(`/students/${encodeURIComponent(id)}`).then(({ data }) => data),
    enabled: dialog !== "delete",
  });
  const student = query.data;

  if (!student) return <Page>{query.error ? <Failed error={query.error} retry={query.refetch} /> : <Loading rows={8} />}</Page>;

  const savePhoto = async (photo: string | null) => {
    await (photo ? uploadPhoto(student.id, photo) : deletePhoto(student.id));
    await queryClient.invalidateQueries();
    toast(photo ? "Photo saved" : "Photo removed", { saved: true });
  };
  const { attendances, results, enrollments } = student;
  const overall = attendanceRate(attendances);
  const average = averageOf(results.map(({ marks, totalMarks }) => (marks / totalMarks) * 100));
  const subjects = [...new Map([...enrollments, ...results].map(({ subject }) => [subject.id, subject])).values()];
  const subjectName = new Map(subjects.map(({ id: key, name }) => [key, name]));
  const bySubject = subjects.flatMap((subject) => {
    const entries = attendances.filter(({ subjectId }) => subjectId === subject.id);
    const value = attendanceRate(entries);
    return value === null ? [] : [{ ...subject, value, detail: `${subject.name}: ${value}% of ${entries.length} classes` }];
  });

  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching}>
      <Stack.Screen options={{ title: "Student", headerRight: () => <HeaderButton onPress={() => setDialog("edit")}>Edit</HeaderButton> }} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 18, paddingVertical: 6 }}>
        <PhotoButton person={student} onChange={savePhoto} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text medium size="xl" accessibilityRole="header">
            {student.name}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14 }}>
            <Text size="sm" mono tone="text2">
              {student.registrationNumber}
            </Text>
            <StatusDot tone={student.isActive ? "green" : "grey"}>{student.isActive ? "Active" : "Inactive"}</StatusDot>
          </View>
        </View>
      </View>
      <StatGrid>
        <Stat label="Attendance" value={overall} unit="%">
          {overall === null ? null : overall < minimumAttendance ? (
            <Text size="sm" tone="danger">
              Below your {minimumAttendance}% minimum
            </Text>
          ) : (
            `Minimum ${minimumAttendance}%`
          )}
        </Stat>
        <Stat label="Classes missed" value={attendances.filter(({ status }) => status === "ABSENT").length}>
          {`of ${attendances.length}`}
        </Stat>
        <Stat label="Average result" value={average} unit="%">
          {results.length ? `${results.length} ${results.length === 1 ? "subject" : "subjects"}` : "No results yet"}
        </Stat>
        <Stat label="Subjects now" value={enrollments.filter(({ status }) => status === "ENROLLED").length} />
      </StatGrid>

      <Card>
        <Text medium accessibilityRole="header" style={{ marginBottom: 12 }}>
          Attendance
        </Text>
        {attendances.length === 0 && (
          <Text size="sm" tone="muted" style={{ textAlign: "center", paddingVertical: 24 }}>
            No attendance yet
          </Text>
        )}
        {byMonth(attendances).map(([month, entries], index) => (
          <View key={month} style={{ borderTopWidth: index ? 1 : 0, borderColor: colors.rule, paddingTop: index ? 10 : 0, paddingBottom: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
              <Text size="sm" tone="muted">
                {monthOf(`${month}-01`)}
              </Text>
              <Text size="sm" mono tone="muted">
                {percent(attendanceRate(entries))}
              </Text>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 2 }}>
              {[...entries].reverse().map(({ id: key, date, status, subjectId }) => (
                <View key={key} accessible accessibilityLabel={`${shortDay(date)}, ${subjectName.get(subjectId) ?? "Subject"}: ${statusLabel[status]}`}>
                  <Mark status={status} size={20} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </Card>

      {bySubject.length > 0 && (
        <Card>
          <Text medium accessibilityRole="header" style={{ marginBottom: 14 }}>
            Attendance by subject
          </Text>
          <BarList items={bySubject} minimum={minimumAttendance} />
        </Card>
      )}

      <Card>
        <Text medium accessibilityRole="header" style={{ marginBottom: 4 }}>
          Results
        </Text>
        {results.length === 0 && (
          <Text size="sm" tone="muted" style={{ textAlign: "center", paddingVertical: 24 }}>
            No results yet
          </Text>
        )}
        {results.map(({ id: key, subject, marks, totalMarks, grade, remarks }, index) => (
          <View key={key} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
            <View style={{ flex: 1 }}>
              <Text>{subject.name}</Text>
              <Text size="xs" mono={!remarks} tone="muted">
                {remarks || subject.code}
              </Text>
            </View>
            <Text size="sm" mono tone="text2">
              {marks} / {totalMarks}
            </Text>
            <Text mono tone={grade === "F" ? "danger" : "text"} style={{ width: 30, textAlign: "right" }}>
              {gradeLabel(grade)}
            </Text>
          </View>
        ))}
      </Card>

      <Card>
        <Text medium accessibilityRole="header" style={{ marginBottom: 4 }}>
          Details
        </Text>
        <Facts
          items={[
            ["Department", student.department.name],
            ["Gender", sentence(student.gender)],
            ["Email", student.email],
            ["Phone", student.phone],
            ["Date of birth", day(student.dateOfBirth)],
            ["Address", student.address],
            ["Added", day(student.createdAt)],
          ]}
        />
      </Card>
      <Button variant="danger" onPress={() => setDialog("delete")}>
        Delete student
      </Button>
      {dialog === "edit" && <RecordForm config={resources.students} row={student} onClose={() => setDialog(null)} />}
      {dialog === "delete" && <DeleteRecord config={resources.students} row={student} onClose={() => setDialog(null)} onDeleted={() => router.back()} />}
    </Page>
  );
}

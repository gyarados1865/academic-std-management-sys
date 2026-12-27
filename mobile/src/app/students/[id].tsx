import { studentCard } from "@shared/card";
import { day, gradeLabel, sentence } from "@shared/format";
import { attendanceRate, averageOf } from "@shared/marks";
import { resources } from "@shared/resources";
import type { AttendanceStatus, Grade, Id, Row } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import IdCardIcon from "lucide-react-native/icons/id-card";
import { useState } from "react";
import { View } from "react-native";

import { Avatar, PhotoButton } from "@/components/avatar";
import { CardHead, Quiet } from "@/components/board";
import { BarList } from "@/components/charts";
import { MarkHistory } from "@/components/history";
import { CardSheet } from "@/components/id-card";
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
  department: { name: string; minimumAttendance: number };
  semester: { name: string; course: { name: string } } | null;
  enrollments: { id: Id; status: string; subject: Subject }[];
  attendances: { id: Id; date: string; status: AttendanceStatus; subjectId: Id }[];
  results: { id: Id; marks: number; totalMarks: number; grade: Grade; remarks: string | null; subject: Subject }[];
};

export default function Student() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useColors();
  // Only the head of department changes a student.
  const isHead = useUser().role === "hod";
  const toast = useToast();
  const [dialog, setDialog] = useState<"card" | "edit" | "delete" | null>(null);
  const query = useQuery({
    queryKey: ["student", id],
    queryFn: () => api<{ data: Detail }>(`/students/${encodeURIComponent(id)}`).then(({ data }) => data),
    enabled: dialog !== "delete",
  });
  const student = query.data;

  if (!student) return <Page>{query.error ? <Failed error={query.error} retry={query.refetch} /> : <Loading rows={8} />}</Page>;

  const savePhoto = async (photo: string | null) => {
    await (photo ? uploadPhoto(`students/${student.id}`, photo) : deletePhoto(`students/${student.id}`));
    await queryClient.invalidateQueries();
    toast(photo ? "Photo saved" : "Photo removed", { saved: true });
  };
  const { attendances, results, enrollments } = student;
  const { minimumAttendance } = student.department;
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
      <Stack.Screen options={{ title: "Student", headerRight: isHead ? () => <HeaderButton onPress={() => setDialog("edit")}>Edit</HeaderButton> : undefined }} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 18, paddingVertical: 6 }}>
        {isHead ? <PhotoButton person={student} onChange={savePhoto} /> : <Avatar person={student} size={88} />}
        <View style={{ flex: 1, gap: 4 }}>
          <Text medium size="xl" accessibilityRole="header">
            {student.name}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14 }}>
            <Text size="sm" tnum tone="text2">
              {student.registrationNumber}
            </Text>
            <StatusDot tone={student.isActive ? "green" : "grey"}>{student.isActive ? "Active" : "Inactive"}</StatusDot>
          </View>
          {student.semester && (
            <Text size="sm" tone="text2">
              {student.semester.name}, {student.semester.course.name}
            </Text>
          )}
        </View>
      </View>
      {isHead && (
        <Button variant="secondary" icon={IdCardIcon} onPress={() => setDialog("card")}>
          Student card
        </Button>
      )}
      <StatGrid>
        <Stat label="Attendance" value={overall} unit="%">
          {overall === null ? null : overall < minimumAttendance ? (
            <Text size="sm" tone="danger">
              Below the {minimumAttendance}% minimum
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
        <CardHead title="Attendance" />
        <MarkHistory days={attendances.map((entry) => ({ ...entry, subject: subjectName.get(entry.subjectId) ?? "Subject" }))} />
      </Card>

      {bySubject.length > 0 && (
        <Card>
          <CardHead title="Attendance by subject" />
          <BarList items={bySubject} minimum={minimumAttendance} />
        </Card>
      )}

      <Card>
        <CardHead title="Results" />
        {results.length === 0 && <Quiet>No results yet</Quiet>}
        {results.map(({ id: key, subject, marks, totalMarks, grade, remarks }, index) => (
          <View key={key} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
            <View style={{ flex: 1 }}>
              <Text>{subject.name}</Text>
              <Text size="xs" tnum={!remarks} tone="muted">
                {remarks || subject.code}
              </Text>
            </View>
            <Text size="sm" tnum tone="text2">
              {marks} / {totalMarks}
            </Text>
            <Text tnum tone={grade === "F" ? "danger" : "text"} style={{ width: 30, textAlign: "right" }}>
              {gradeLabel(grade)}
            </Text>
          </View>
        ))}
      </Card>

      <Card>
        <CardHead title="Details" />
        <Facts
          items={[
            ["Department", student.department.name],
            ["Gender", sentence(student.gender)],
            ["Email", student.email],
            ["Phone", student.phone],
            ["Date of birth", day(student.dateOfBirth)],
            ["Address", student.address],
            ["Here since", day(student.createdAt)],
          ]}
        />
      </Card>
      {isHead && (
        <Button variant="danger" onPress={() => setDialog("delete")}>
          Delete student
        </Button>
      )}
      {dialog === "card" && <CardSheet card={studentCard(student)} onClose={() => setDialog(null)} onEdit={() => setDialog("edit")} />}
      {dialog === "edit" && <RecordForm config={resources.students} row={student} onClose={() => setDialog(null)} />}
      {dialog === "delete" && <DeleteRecord config={resources.students} row={student} onClose={() => setDialog(null)} onDeleted={() => router.back()} />}
    </Page>
  );
}

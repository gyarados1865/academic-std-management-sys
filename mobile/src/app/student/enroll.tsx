import { plural } from "@shared/format";
import { genders } from "@shared/resources";
import { requestPlace } from "@shared/student";
import type { Id, OpenSemester, Programme, StudentHome } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import GraduationCap from "lucide-react-native/icons/graduation-cap";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { CardHead, Quiet } from "@/components/board";
import { Select } from "@/components/fields";
import { WaitingRequest } from "@/components/join-department";
import { Text } from "@/components/text";
import { WideTile } from "@/components/tile";
import { useToast } from "@/components/toast";
import { Button, Card, Empty, Failed, Loading, Notice, Page, StatusDot } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useOwnRequest, useStudentHome, useSubmit } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

/** What comes with a semester: every subject, and who teaches it. */
const Subjects = ({ semester: { name, subjects } }: { semester: OpenSemester }) => {
  const colors = useColors();
  const hours = subjects.reduce((sum, { creditHours }) => sum + creditHours, 0);
  return (
    <Card>
      <CardHead title={`What you'll take in ${name}`} note={subjects.length ? `${plural(subjects.length, "subject")}, ${plural(hours, "credit hour")}` : undefined} />
      {subjects.length === 0 && <Quiet>Its subjects aren't chosen yet. You get them as soon as they are</Quiet>}
      {subjects.map(({ id, name: subject, code, creditHours, teacher }, index) => (
        <View key={id} style={{ paddingVertical: 11, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
          <Text medium numberOfLines={2}>
            {subject}
          </Text>
          <Text size="sm" tone="text2">
            {teacher ?? "No teacher yet"}
          </Text>
          <Text size="sm" tone="muted">
            {code}, {plural(creditHours, "credit hour")}
          </Text>
        </View>
      ))}
    </Card>
  );
};

const Choose = ({ programmes, home, declinedId }: { programmes: Programme[]; home: StudentHome; declinedId?: Id }) => {
  const colors = useColors();
  const toast = useToast();
  const [departmentId, setDepartmentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [gender, setGender] = useState("");

  const mine = new Set(home.records.map(({ semester }) => semester?.id));
  const department = programmes.find(({ id }) => id === departmentId) ?? programmes.find(({ known }) => known) ?? programmes[0]!;
  const course = department.courses.find(({ id }) => id === courseId) ?? department.courses[0]!;
  const semester = course.semesters.find(({ id }) => id === semesterId) ?? course.semesters.find(({ id }) => !mine.has(id) && id !== declinedId) ?? course.semesters[0]!;
  const settled = mine.has(semester.id) || semester.id === declinedId;

  const { submit, busy, fields, message } = useSubmit(async () => {
    await api("/student/request", { method: "POST", body: { semesterId: semester.id, ...(!department.known && { gender }) } });
    await queryClient.invalidateQueries({ queryKey: ["own-request"] });
    toast("Request sent", { saved: true });
  });

  return (
    <>
      <Card style={{ gap: 16 }}>
        <Select label="Department" value={department.id} choices={programmes.map(({ id, name }) => [id, name])} onChange={setDepartmentId} hint={`Headed by ${department.head}`} />
        <Select label="Course" value={course.id} choices={department.courses.map(({ id, name }) => [id, name])} onChange={setCourseId} hint={plural(course.durationYears, "year")} />
        <View accessibilityRole="radiogroup" accessibilityLabel="Semester" style={{ gap: 8 }}>
          <Text size="sm" tone="text2" style={{ marginLeft: 2 }}>
            Semester
          </Text>
          {course.semesters.map((row) => {
            const checked = row.id === semester.id;
            return (
              <Pressable
                key={row.id}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                onPress={() => setSemesterId(row.id)}
                style={{ minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18, borderWidth: 2, borderColor: checked ? colors.text : colors.line, backgroundColor: checked ? colors.raised : "transparent", paddingHorizontal: 14, paddingVertical: 8 }}
              >
                <View style={{ flex: 1 }}>
                  <Text medium>{row.name}</Text>
                  <Text size="sm" tone="muted">
                    {plural(row.subjects.length, "subject")}
                  </Text>
                </View>
                {mine.has(row.id) ? (
                  <StatusDot tone="green">You're here</StatusDot>
                ) : row.id === declinedId ? (
                  <StatusDot tone="red">Declined</StatusDot>
                ) : (
                  <StatusDot tone={row.status === "ACTIVE" ? "green" : "amber"}>{row.status === "ACTIVE" ? "Running" : "Upcoming"}</StatusDot>
                )}
              </Pressable>
            );
          })}
        </View>
        {!department.known && <Select label="Gender" value={gender} choices={genders} onChange={setGender} error={fields.gender} hint="For your record in the department" />}
        {message && !fields.gender ? <Notice>{message}</Notice> : null}
        <Button busy={busy} disabled={settled || (!department.known && !gender)} onPress={() => submit()}>
          Ask to be enrolled
        </Button>
        <Text size="sm" tone="text2">
          {department.head} gets your name and email address. Once accepted, they give you a roll number, and they and the admins also see the picture, phone number and address on your card.
        </Text>
      </Card>
      <Subjects semester={semester} />
    </>
  );
};

/** Where a student asks for their semester. Its subjects and teachers come along by themselves. */
export default function Enroll() {
  const home = useStudentHome();
  const request = useOwnRequest();
  const programmes = useQuery({ queryKey: ["programmes"], queryFn: () => api<{ data: Programme[] }>("/student/programmes").then(({ data }) => data) });
  const refresh = () => Promise.all([home.refetch(), request.refetch(), programmes.refetch()]);
  const failed = [home, request, programmes].find(({ data, error }) => data === undefined && error)?.error;
  if (failed || !home.data || request.data === undefined || !programmes.data) return <Page>{failed ? <Failed error={failed} retry={refresh} /> : <Loading rows={8} />}</Page>;

  const own = request.data;
  const waiting = own?.status === "PENDING";
  const asked = waiting && programmes.data.flatMap(({ courses }) => courses.flatMap(({ semesters }) => semesters)).find(({ id }) => id === own.semester?.id);
  return (
    <Page refresh={refresh} refreshing={programmes.isRefetching}>
      <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
        Subjects and teachers come with your semester
      </Text>
      {home.data.records.map(({ id, semester, department, registrationNumber }) => (
        <WideTile key={id} tone="lime" icon={GraduationCap} title={semester ? `You're in ${semester.name} of ${semester.course.name}` : `You're in ${department}, without a semester`}>
          {`${department}, roll number ${registrationNumber}`}
        </WideTile>
      ))}
      {own?.status === "DECLINED" && <Notice>{`The head of ${own.department.name} declined ${requestPlace(own)}. You can ask for a different semester`}</Notice>}
      {waiting ? (
        <>
          <WaitingRequest request={own} path="/student/request" />
          {asked && <Subjects semester={asked} />}
        </>
      ) : programmes.data.length ? (
        <Choose programmes={programmes.data} home={home.data} declinedId={own?.semester?.id} />
      ) : (
        <Card>
          <Empty drawing="school" title="No semester is open at the moment">
            A head of department opens a semester when students can enroll. Check again later.
          </Empty>
        </Card>
      )}
    </Page>
  );
}

import { ago, plural } from "@shared/format";
import type { AdminDepartmentDetail } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";

import { Places, TitleHead, useOpen } from "@/components/about";
import { Avatar } from "@/components/avatar";
import { CardHead, Line, Quiet } from "@/components/board";
import { Compare } from "@/components/compare";
import { BelowMinimum, Stat, StatGrid } from "@/components/stats";
import { SemesterBlock } from "@/components/structure";
import { Card, Failed, Loading, Page } from "@/components/ui";
import { api } from "@/lib/api";
import { useFigures } from "@/lib/hooks";

const Found = ({ department }: { department: AdminDepartmentDetail }) => {
  const open = useOpen();
  const { id, name, code, description, head, totals, courses, teachers, requests, minimumAttendance } = department;
  const figures = useFigures({ departmentId: id }).data;
  const waiting = requests.filter(({ status }) => status === "PENDING");
  return (
    <>
      <TitleHead title={name} note={description ? `${code}. ${description}` : code} />
      <Places
        places={[
          ["Head of department", head?.name, head?.suspendedAt ? "Suspended" : head?.email, head && `/admin/users?user=${head.id}`],
          ["Students", plural(totals.students, "student"), `in ${plural(totals.courses, "course")}`, `/records/students?departmentId=${id}`],
          ["Teachers", plural(totals.teachers, "teacher"), `for ${plural(totals.subjects, "subject")}`, `/records/teachers?departmentId=${id}`],
          ["Analytics", "Attendance and results", `Minimum attendance ${minimumAttendance}%`, `/analytics?departmentId=${id}`],
        ]}
      />
      <StatGrid>
        <Stat label="Attendance" value={figures?.attendance.rate ?? null} unit="%">
          Last 12 months
        </Stat>
        <Stat label="Average result" value={figures?.results.average ?? null} unit="%">
          {figures?.results.total ? plural(figures.results.total, "result") : null}
        </Stat>
        <Stat label="Passed" value={figures?.results.passRate ?? null} unit="%" />
        <Stat label="Below the minimum" value={figures?.attendance.belowMinimum.total ?? null}>
          {figures ? "Students" : null}
        </Stat>
      </StatGrid>
      {courses.length === 0 && (
        <Card>
          <CardHead title="Courses" />
          <Quiet>No courses yet</Quiet>
        </Card>
      )}
      {courses.map((course) => (
        <Card key={course.id}>
          <CardHead title={course.name} note={course.code} to={`/courses/${course.id}`} link="Open" />
          {course.semesters.length === 0 && <Quiet>No semesters yet</Quiet>}
          {course.semesters.map((semester, index) => (
            <SemesterBlock key={semester.id} semester={semester} first={!index} />
          ))}
        </Card>
      ))}
      <Card>
        <CardHead title="Teachers" />
        {teachers.length === 0 && <Quiet>No teachers yet</Quiet>}
        {teachers.map((teacher) => (
          <Line
            key={teacher.id}
            onPress={open(`/teachers/${teacher.id}`)}
            lead={<Avatar person={{ id: teacher.id, name: teacher.name, photoId: teacher.photoId, from: "teachers" }} size={42} />}
            title={teacher.name}
            note={teacher.designation ?? teacher.employeeId}
            value={String(teacher._count.subjects)}
            valueNote={teacher._count.subjects === 1 ? "subject" : "subjects"}
          />
        ))}
      </Card>
      {waiting.length > 0 && (
        <Card>
          <CardHead title="Requests waiting" note="The head of department answers these" />
          {waiting.map(({ id: key, kind, user, semester, createdAt }) => (
            <Line key={key} title={user.name} note={kind === "teacher" ? "Wants to teach here" : semester ? `${semester.course.name}, ${semester.name}` : user.email} valueNote={ago(createdAt)} />
          ))}
        </Card>
      )}
      {figures && (
        <>
          <Compare data={figures} only={["courses", "subjects", "teachers"]} />
          <BelowMinimum data={figures} limit={5} more={`/analytics?departmentId=${id}`} />
        </>
      )}
    </>
  );
};

/** One department as an admin sees it, from its head down to each subject. */
export default function Department() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({ queryKey: ["admin", "department", id], queryFn: () => api<{ data: AdminDepartmentDetail }>(`/admin/departments/${encodeURIComponent(id)}`).then(({ data }) => data) });
  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching}>
      <Stack.Screen options={{ title: "Department" }} />
      {query.data ? <Found department={query.data} /> : query.error ? <Failed error={query.error} retry={query.refetch} /> : <Loading rows={8} />}
    </Page>
  );
}

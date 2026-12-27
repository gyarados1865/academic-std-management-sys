import { gradeLabel, percent, plural, sentence, today } from "@shared/format";
import { rateWith } from "@shared/marks";
import { trendPoints } from "@shared/trend";
import type { DepartmentOf, Marksheet, Register, Row, SubjectOf } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import { Places, RecordPage, TitleHead, useDepartmentPage, useOpen } from "@/components/about";
import { Avatar } from "@/components/avatar";
import { CardHead, Quiet } from "@/components/board";
import { ChartCard, ColumnChart, LineChart } from "@/components/charts";
import { Stat, StatGrid } from "@/components/stats";
import { MarkLine } from "@/components/subject-lines";
import { Button, Card, Failed, Loading } from "@/components/ui";
import { api } from "@/lib/api";
import { useFigures, useUser } from "@/lib/hooks";

type Detail = Row & SubjectOf & { description: string | null; department: DepartmentOf };

const Found = ({ subject }: { subject: Detail }) => {
  const open = useOpen();
  const router = useRouter();
  const { role } = useUser();
  const { id, department, semester, teacher } = subject;
  const departmentPage = useDepartmentPage(department.id);
  const figures = useFigures({ subjectId: id }).data;
  const people = useQuery({
    queryKey: ["class", id],
    queryFn: async () => {
      const date = today();
      const [register, marksheet] = await Promise.all([api<{ data: Register }>("/register", { query: { subjectId: id, date } }), api<{ data: Marksheet }>("/marksheet", { query: { subjectId: id } })]);
      const results = new Map(marksheet.data.students.map((student) => [student.id, student.result]));
      return register.data.students.map((student) => ({ ...student, rate: rateWith(student, student.marks[date]), result: results.get(student.id) ?? null }));
    },
  });
  return (
    <>
      <TitleHead title={subject.name} note={`${subject.code}, ${plural(subject.creditHours, "credit hour")}${subject.description ? `. ${subject.description}` : ""}`} />
      <Places
        places={[
          ["Department", department.name, department.head && `Head: ${department.head.name}`, departmentPage],
          ["Course", semester.course.name, `${semester.name}, ${sentence(semester.status)?.toLowerCase()}`, `/courses/${semester.course.id}`],
          ["Teacher", teacher?.name, null, teacher && `/teachers/${teacher.id}`],
        ]}
      />
      <Button variant="secondary" onPress={() => router.navigate({ pathname: role === "teacher" ? "/attendance" : "/registers", params: { subject: id } })}>
        Open the register
      </Button>
      <StatGrid>
        <Stat label="Students" value={people.data?.length ?? null} />
        <Stat label="Attendance" value={figures?.attendance.rate ?? null} unit="%">{`Minimum ${department.minimumAttendance}%`}</Stat>
        <Stat label="Average result" value={figures?.results.average ?? null} unit="%">
          {figures?.results.total ? plural(figures.results.total, "result") : null}
        </Stat>
        <Stat label="Passed" value={figures?.results.passRate ?? null} unit="%" />
      </StatGrid>
      <Card>
        <CardHead title="Students" />
        {people.error ? (
          <Failed error={people.error} retry={people.refetch} />
        ) : !people.data ? (
          <Loading rows={5} />
        ) : people.data.length === 0 ? (
          <Quiet>Nobody takes this subject yet</Quiet>
        ) : (
          people.data.map(({ rate, result, ...student }, index) => (
            <MarkLine
              key={student.id}
              first={!index}
              delay={Math.min(index, 10) * 40}
              onPress={open(`/students/${student.id}`)}
              lead={<Avatar person={{ id: student.id, name: student.name, photoId: student.photoId }} size={40} />}
              title={student.name}
              note={student.registrationNumber}
              rate={rate}
              minimum={department.minimumAttendance}
              marks={result && { ...result, grade: gradeLabel(result.grade), failed: result.grade === "F" }}
            />
          ))
        )}
      </Card>
      {figures && (
        <>
          <ChartCard
            title="Attendance over time"
            note="Last 12 months"
            empty="No attendance yet"
            columns={[{ label: "Period" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
            rows={figures.attendance.trend.map(({ total, rate }, index) => [trendPoints(figures)[index]!.title, total, `${rate}%`])}
          >
            <LineChart name="Attendance over time" points={trendPoints(figures)} unit="%" reference={{ value: department.minimumAttendance, label: `Minimum ${department.minimumAttendance}%` }} />
          </ChartCard>
          <ChartCard
            title="Grades"
            note={figures.results.average === null ? undefined : `${percent(figures.results.average)} on average`}
            empty="No results yet"
            columns={[{ label: "Grade" }, { label: "Results", numeric: true }]}
            rows={figures.results.total ? figures.results.grades.map(({ grade, count }) => [gradeLabel(grade), count]) : []}
          >
            <ColumnChart name="Grades" bars={figures.results.grades.map(({ grade, count }) => ({ label: gradeLabel(grade), value: count }))} />
          </ChartCard>
        </>
      )}
    </>
  );
};

/** Everything about one subject: where it belongs, who teaches it, and how everyone in it does. */
export default function Subject() {
  return <RecordPage<Detail> name="subjects">{(subject) => <Found subject={subject} />}</RecordPage>;
}

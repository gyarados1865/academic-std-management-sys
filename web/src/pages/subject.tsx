import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";

import { gradeLabel, percent, plural, sentence, today } from "@shared/format";
import { rateWith } from "@shared/marks";
import { canWrite, resources } from "@shared/resources";
import { periodsNote, trendPoints } from "@shared/trend";
import type { DepartmentOf, Marksheet, Register, Row, SubjectOf } from "@shared/types";
import { Back, Place, To, useDepartmentPage } from "../components/about";
import { ChartCard, ColumnChart, LineChart } from "../components/charts";
import { Presence } from "../components/motion";
import { RecordForm } from "../components/record-form";
import { ClassTable } from "../components/class-table";
import { Stat } from "../components/stats";
import { Button, Card, Failed, Loading, PageHeader } from "../components/ui";
import { api } from "../lib/api";
import { useFigures, useUser } from "../lib/hooks";

type Detail = Row & SubjectOf & { description: string | null; department: DepartmentOf };

const Found = ({ subject }: { subject: Detail }) => {
  const { role } = useUser();
  const [editing, setEditing] = useState(false);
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
      <PageHeader title={subject.name} note={`${subject.code}, ${plural(subject.creditHours, "credit hour")}${subject.description ? `. ${subject.description}` : ""}`}>
        {canWrite(resources.subjects, role) && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit subject
          </Button>
        )}
      </PageHeader>
      <Place
        facts={[
          ["Department", <To to={departmentPage}>{department.name}</To>, department.head && `Head: ${department.head.name}`],
          ["Course", <To to={`/courses/${semester.course.id}`}>{semester.course.name}</To>, semester.course.code],
          ["Semester", semester.name, sentence(semester.status)],
          ["Teacher", teacher && <To to={`/teachers/${teacher.id}`}>{teacher.name}</To>, teacher && <To to={`/attendance?subject=${id}`}>Open the register</To>],
        ]}
      />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat label="Students" value={people.data?.length ?? null} />
        <Stat label="Attendance" value={figures?.attendance.rate ?? null} unit="%">
          Minimum {department.minimumAttendance}%
        </Stat>
        <Stat label="Average result" value={figures?.results.average ?? null} unit="%">
          {Boolean(figures?.results.total) && plural(figures!.results.total, "result")}
        </Stat>
        <Stat label="Passed" value={figures?.results.passRate ?? null} unit="%" />
      </div>

      <div className="mt-3.5 space-y-3.5">
        <Card className="overflow-hidden px-0! pb-2!">
          <h2 className="mb-2 px-5.5 font-medium max-sm:px-5">Students</h2>
          {people.isPending ? (
            <div className="px-5.5">
              <Loading rows={5} />
            </div>
          ) : people.error ? (
            <Failed error={people.error} retry={people.refetch} />
          ) : (
            <ClassTable students={people.data} minimum={department.minimumAttendance} />
          )}
        </Card>
        {figures && (
          <div className="grid gap-3.5 lg:grid-cols-2">
            <ChartCard
              title="Attendance over time"
              note={periodsNote[figures.bucket]}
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
          </div>
        )}
      </div>
      <Presence>{editing && <RecordForm config={resources.subjects} row={subject} onClose={() => setEditing(false)} />}</Presence>
    </>
  );
};

/** Everything about one subject: where it belongs, who teaches it, and how everyone in it does. */
export const Subject = () => {
  const { id = "" } = useParams();
  const query = useQuery({ queryKey: ["subject", id], queryFn: () => api<{ data: Detail }>(`/subjects/${encodeURIComponent(id)}`).then(({ data }) => data) });
  if (query.isPending) return <Loading rows={8} />;
  return (
    <>
      <Back to="/subjects">Subjects</Back>
      {query.error ? <Failed error={query.error} retry={query.refetch} /> : <Found subject={query.data} />}
    </>
  );
};

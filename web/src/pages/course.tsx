import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";

import { percent, plural } from "@shared/format";
import { canWrite, resources } from "@shared/resources";
import type { DepartmentOf, Row, SemesterTree } from "@shared/types";
import { Back, Place, To, useDepartmentPage } from "../components/about";
import { CardHead } from "../components/board";
import { Compare } from "../components/compare";
import { Presence } from "../components/motion";
import { RecordForm } from "../components/record-form";
import { BelowMinimum, Stat, StudentList } from "../components/stats";
import { SemesterBlock } from "../components/structure";
import { Button, Card, Failed, Loading, PageHeader } from "../components/ui";
import { api } from "../lib/api";
import { useFigures, useUser } from "../lib/hooks";

type Detail = Row & { name: string; code: string; durationYears: number; totalSemesters: number; department: DepartmentOf; semesters: SemesterTree[] };

const Found = ({ course }: { course: Detail }) => {
  const { role } = useUser();
  const [editing, setEditing] = useState(false);
  const { department, semesters } = course;
  const departmentPage = useDepartmentPage(department.id);
  const figures = useFigures({ courseId: course.id }).data;
  const teachers = new Map(semesters.flatMap(({ subjects }) => subjects).flatMap(({ teacher }) => (teacher ? [[teacher.id, teacher.name] as const] : [])));

  return (
    <>
      <PageHeader title={course.name} note={course.code}>
        {canWrite(resources.courses, role) && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit course
          </Button>
        )}
      </PageHeader>
      <Place
        facts={[
          ["Department", <To to={departmentPage}>{department.name}</To>, department.head && `Head: ${department.head.name}`],
          ["Length", plural(course.durationYears, "year"), `${semesters.length} of ${plural(course.totalSemesters, "semester")} set up`],
          ["Students", plural(semesters.reduce((sum, { _count }) => sum + _count.students, 0), "student"), figures && figures.counts.classes > 0 && `in ${plural(figures.counts.classes, "subject")}`],
          [
            "Teachers",
            teachers.size > 0 && (
              <span className="flex flex-wrap gap-x-3">
                {[...teachers].map(([id, name]) => (
                  <To key={id} to={`/teachers/${id}`}>
                    {name}
                  </To>
                ))}
              </span>
            ),
          ],
        ]}
      />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat label="Attendance" value={figures?.attendance.rate ?? null} unit="%">
          Minimum {department.minimumAttendance}%
        </Stat>
        <Stat label="Average result" value={figures?.results.average ?? null} unit="%">
          {Boolean(figures?.results.total) && plural(figures!.results.total, "result")}
        </Stat>
        <Stat label="Passed" value={figures?.results.passRate ?? null} unit="%" />
        <Stat label="Below the minimum" value={figures?.attendance.belowMinimum.total ?? null}>
          {figures && "Students, last 12 months"}
        </Stat>
      </div>
      <div className="mt-3.5 grid items-start gap-3.5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-3.5">
          <Card>
            <CardHead title="Semesters and subjects" />
            {semesters.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No semesters yet</p>
            ) : (
              <div className="space-y-4">
                {semesters.map((semester) => (
                  <SemesterBlock key={semester.id} semester={semester} />
                ))}
              </div>
            )}
          </Card>
          {figures && <Compare data={figures} only={["subjects", "teachers"]} />}
        </div>
        {figures && (
          <div className="space-y-3.5">
            <BelowMinimum data={figures} limit={5} more={`/analytics?course=${course.id}`} />
            <StudentList title="Best results" students={figures.results.top.slice(0, 5)} empty="No results yet" figure={({ average, total }) => ({ value: percent(average), note: plural(total, "result") })} />
          </div>
        )}
      </div>
      <Presence>{editing && <RecordForm config={resources.courses} row={course} onClose={() => setEditing(false)} />}</Presence>
    </>
  );
};

/** Everything about one course, down to who teaches what. */
export const Course = () => {
  const { id = "" } = useParams();
  const query = useQuery({ queryKey: ["course", id], queryFn: () => api<{ data: Detail }>(`/courses/${encodeURIComponent(id)}`).then(({ data }) => data) });
  if (query.isPending) return <Loading rows={8} />;
  return (
    <>
      <Back to="/courses">Courses</Back>
      {query.error ? <Failed error={query.error} retry={query.refetch} /> : <Found course={query.data} />}
    </>
  );
};

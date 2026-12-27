import { percent, plural } from "@shared/format";
import type { DepartmentOf, Row, SemesterTree } from "@shared/types";

import { Places, RecordPage, TitleHead, useDepartmentPage } from "@/components/about";
import { CardHead, Quiet } from "@/components/board";
import { Compare } from "@/components/compare";
import { BelowMinimum, Stat, StatGrid, StudentList } from "@/components/stats";
import { SemesterBlock } from "@/components/structure";
import { Card } from "@/components/ui";
import { useFigures } from "@/lib/hooks";

type Detail = Row & { name: string; code: string; durationYears: number; totalSemesters: number; department: DepartmentOf; semesters: SemesterTree[] };

const Found = ({ course }: { course: Detail }) => {
  const { department, semesters } = course;
  const departmentPage = useDepartmentPage(department.id);
  const figures = useFigures({ courseId: course.id }).data;
  return (
    <>
      <TitleHead title={course.name} note={`${course.code}, ${plural(course.durationYears, "year")}, ${semesters.length} of ${plural(course.totalSemesters, "semester")} set up`} />
      <Places places={[["Department", department.name, department.head && `Head: ${department.head.name}`, departmentPage]]} />
      <StatGrid>
        <Stat label="Students" value={semesters.reduce((sum, { _count }) => sum + _count.students, 0)} />
        <Stat label="Attendance" value={figures?.attendance.rate ?? null} unit="%">{`Minimum ${department.minimumAttendance}%`}</Stat>
        <Stat label="Average result" value={figures?.results.average ?? null} unit="%">
          {figures?.results.total ? plural(figures.results.total, "result") : null}
        </Stat>
        <Stat label="Passed" value={figures?.results.passRate ?? null} unit="%" />
      </StatGrid>
      <Card>
        <CardHead title="Semesters and subjects" />
        {semesters.length === 0 && <Quiet>No semesters yet</Quiet>}
        {semesters.map((semester, index) => (
          <SemesterBlock key={semester.id} semester={semester} first={!index} />
        ))}
      </Card>
      {figures && (
        <>
          <Compare data={figures} only={["subjects", "teachers"]} />
          <BelowMinimum data={figures} limit={5} more={`/analytics?courseId=${course.id}`} />
          <StudentList title="Best results" students={figures.results.top} empty="No results yet" figure={({ average, total }) => ({ value: percent(average), note: plural(total, "result") })} />
        </>
      )}
    </>
  );
};

/** Everything about one course, down to who teaches what. */
export default function Course() {
  return <RecordPage<Detail> name="courses">{(course) => <Found course={course} />}</RecordPage>;
}

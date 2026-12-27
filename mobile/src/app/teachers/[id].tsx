import { teacherCard } from "@shared/card";
import { day, percent, plural } from "@shared/format";
import type { DepartmentOf, RecordAccount, Row, SubjectOf } from "@shared/types";

import { PersonHead, Places, RecordPage, accountFact, useDepartmentPage, useOpen } from "@/components/about";
import { CardHead, Line, Quiet } from "@/components/board";
import { BelowMinimum, Stat, StatGrid } from "@/components/stats";
import { Card, Facts } from "@/components/ui";
import { useFigures } from "@/lib/hooks";

type Detail = Row & {
  name: string;
  employeeId: string;
  photoId: string | null;
  department: DepartmentOf;
  subjects: (SubjectOf & { _count: { enrollments: number } })[];
  account?: RecordAccount;
};

const Found = ({ teacher, showCard }: { teacher: Detail; showCard: () => void }) => {
  const open = useOpen();
  const { department, subjects } = teacher;
  const departmentPage = useDepartmentPage(department.id);
  const figures = useFigures({ teacherId: teacher.id }).data;
  const byId = new Map(figures?.compare.subjects?.map((group) => [group.id, group]));
  return (
    <>
      <PersonHead of="teachers" person={teacher} number={teacher.employeeId} note={teacher.account?.role === "hod" ? "Head of department" : undefined} onCard={showCard} />
      <Places
        places={[
          ["Department", department.name, department.head && `Head: ${department.head.name}`, departmentPage],
          ["Designation", teacher.designation, teacher.qualification],
        ]}
      />
      <StatGrid>
        <Stat label="Subjects" value={subjects.length} />
        <Stat label="Students" value={figures?.counts.students ?? null} />
        <Stat label="Attendance" value={figures?.attendance.rate ?? null} unit="%">
          In their classes
        </Stat>
        <Stat label="Average result" value={figures?.results.average ?? null} unit="%">
          {figures?.results.total ? `${percent(figures.results.passRate)} passed` : null}
        </Stat>
      </StatGrid>
      <Card>
        <CardHead title="Teaches" note="Attendance in the last 12 months" />
        {subjects.length === 0 && <Quiet>No subjects yet</Quiet>}
        {subjects.map(({ id, code, name, semester, _count }) => {
          const group = byId.get(id);
          return (
            <Line
              key={id}
              onPress={open(`/subjects/${id}`)}
              title={name}
              note={`${code}, ${semester.course.code} ${semester.name}`}
              value={percent(group?.rate ?? null)}
              valueNote={plural(_count.enrollments, "student")}
              bad={group?.rate != null && group.rate < department.minimumAttendance}
            />
          );
        })}
      </Card>
      <Card>
        <CardHead title="Details" />
        <Facts
          items={[
            ["Email", teacher.email],
            ["Phone", teacher.phone],
            ["Address", teacher.address],
            ["Joined", day(teacher.joiningDate)],
            ["Here since", day(teacher.createdAt)],
            accountFact(teacher.account, open),
          ]}
        />
      </Card>
      {figures && <BelowMinimum data={figures} limit={5} more={`/analytics?teacherId=${teacher.id}`} />}
    </>
  );
};

/** Everything about one teacher: where they work, what they teach, and how those classes do. */
export default function Teacher() {
  return (
    <RecordPage<Detail> name="teachers" cardOf={teacherCard}>
      {(teacher, showCard) => <Found teacher={teacher} showCard={showCard} />}
    </RecordPage>
  );
}

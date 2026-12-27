import { studentCard } from "@shared/card";
import { day, gradeLabel, plural, sentence } from "@shared/format";
import { attendanceRate, averageOf } from "@shared/marks";
import type { AttendanceStatus, DepartmentOf, Grade, Id, RecordAccount, Row, SubjectOf } from "@shared/types";

import { PersonHead, Places, RecordPage, accountFact, useDepartmentPage, useOpen } from "@/components/about";
import { CardHead, Quiet } from "@/components/board";
import { MarkHistory } from "@/components/history";
import { Stat, StatGrid } from "@/components/stats";
import { MarkLine } from "@/components/subject-lines";
import { Text } from "@/components/text";
import { Card, Facts } from "@/components/ui";

type Detail = Row & {
  name: string;
  photoId: string | null;
  registrationNumber: string;
  department: DepartmentOf;
  semester: SubjectOf["semester"] | null;
  enrollments: { id: Id; status: string; subject: SubjectOf }[];
  attendances: { id: Id; date: string; status: AttendanceStatus; subjectId: Id }[];
  results: { id: Id; marks: number; totalMarks: number; grade: Grade; remarks: string | null; subject: SubjectOf }[];
  account?: RecordAccount;
};

const Found = ({ student, showCard }: { student: Detail; showCard: () => void }) => {
  const open = useOpen();
  const { attendances, results, enrollments, department, semester } = student;
  const departmentPage = useDepartmentPage(department.id);
  const { minimumAttendance } = department;
  const overall = attendanceRate(attendances);
  const average = averageOf(results.map(({ marks, totalMarks }) => (marks / totalMarks) * 100));
  const statuses = new Map(enrollments.map(({ subject, status }) => [subject.id, status]));
  const subjects = [...new Map([...enrollments, ...results].map(({ subject }) => [subject.id, subject])).values()];
  const subjectName = new Map(subjects.map(({ id, name }) => [id, name]));

  return (
    <>
      <PersonHead of="students" person={student} number={student.registrationNumber} onCard={showCard} />
      <Places
        places={[
          ["Department", department.name, department.head && `Head: ${department.head.name}`, departmentPage],
          ["Course", semester?.course.name, semester?.course.code, semester && `/courses/${semester.course.id}`],
          ["Semester", semester?.name, semester && sentence(semester.status)],
        ]}
      />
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
          {results.length ? plural(results.length, "subject") : "No results yet"}
        </Stat>
        <Stat label="Subjects now" value={enrollments.filter(({ status }) => status === "ENROLLED").length} />
      </StatGrid>

      <Card>
        <CardHead title="Subjects and teachers" />
        {subjects.length === 0 && <Quiet>No subjects yet</Quiet>}
        {subjects.map((subject, index) => {
          const result = results.find((one) => one.subject.id === subject.id);
          const status = statuses.get(subject.id) ?? "COMPLETED";
          return (
            <MarkLine
              key={subject.id}
              first={!index}
              delay={index * 40}
              onPress={open(`/subjects/${subject.id}`)}
              title={subject.name}
              note={`${subject.code}, ${status === "ENROLLED" ? "" : `${sentence(status)?.toLowerCase()}, `}${subject.teacher?.name ?? "no teacher yet"}`}
              rate={attendanceRate(attendances.filter(({ subjectId }) => subjectId === subject.id))}
              minimum={minimumAttendance}
              marks={result && { ...result, grade: gradeLabel(result.grade), failed: result.grade === "F" }}
              more={result?.remarks}
            />
          );
        })}
      </Card>

      <Card>
        <CardHead title="Attendance" />
        <MarkHistory days={attendances.map((entry) => ({ ...entry, subject: subjectName.get(entry.subjectId) ?? "Subject" }))} />
      </Card>

      <Card>
        <CardHead title="Details" />
        <Facts
          items={[
            ["Gender", sentence(student.gender)],
            ["Email", student.email],
            ["Phone", student.phone],
            ["Date of birth", day(student.dateOfBirth)],
            ["Address", student.address],
            ["Here since", day(student.createdAt)],
            accountFact(student.account, open),
          ]}
        />
      </Card>
    </>
  );
};

/** Everything about one student: where they belong, who teaches them, and how they do. */
export default function Student() {
  return (
    <RecordPage<Detail> name="students" cardOf={studentCard}>
      {(student, showCard) => <Found student={student} showCard={showCard} />}
    </RecordPage>
  );
}

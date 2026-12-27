import { useQuery } from "@tanstack/react-query";
import { IdCard } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";

import { studentCard } from "@shared/card";
import { day, gradeLabel, plural, sentence } from "@shared/format";
import { attendanceRate, averageOf } from "@shared/marks";
import { resources } from "@shared/resources";
import type { AttendanceStatus, DepartmentOf, Grade, Id, RecordAccount, Row, SubjectOf } from "@shared/types";
import { AccountLine } from "../components/account-line";
import { Back, Details, Place, To, useDepartmentPage } from "../components/about";
import { Avatar, PhotoButton, usePhotoSaver } from "../components/avatar";
import { MarkHistory } from "../components/history";
import { CardDialog } from "../components/id-card";
import { Meter } from "../components/meter";
import { Presence } from "../components/motion";
import { RecordForm } from "../components/record-form";
import { Stat } from "../components/stats";
import { Button, Card, Failed, Loading, StatusDot, useTitle } from "../components/ui";
import { api } from "../lib/api";
import { useUser } from "../lib/hooks";

type Detail = Row & {
  name: string;
  registrationNumber: string;
  photoId: string | null;
  department: DepartmentOf;
  semester: SubjectOf["semester"] | null;
  enrollments: { id: Id; status: string; subject: SubjectOf }[];
  attendances: { id: Id; date: string; status: AttendanceStatus; subjectId: Id }[];
  results: { id: Id; marks: number; totalMarks: number; grade: Grade; remarks: string | null; subject: SubjectOf }[];
  account?: RecordAccount;
};

/** Name, photo and status. Only the head of department changes them, and a photo chosen here is saved straight away. */
const Profile = ({ student, onEdit, onCard }: { student: Detail; onEdit: () => void; onCard: () => void }) => {
  const { role } = useUser();
  const isHead = role === "hod";
  const { saving, save } = usePhotoSaver(`students/${student.id}`);
  useTitle(student.name);

  return (
    <header className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-4">
      {isHead ? <PhotoButton person={student} size={88} src={saving} onPick={save} /> : <Avatar person={student} size={88} />}
      <div className="mr-auto min-w-0">
        <h1 className="text-[30px] leading-9 font-medium tracking-[-0.025em]">{student.name}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 text-text-2">
          <span className="tnum">{student.registrationNumber}</span>
          <StatusDot tone={student.isActive ? "green" : "grey"}>{student.isActive ? "Active" : "Inactive"}</StatusDot>
        </p>
      </div>
      {role !== "teacher" && (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCard}>
            <IdCard size={16} strokeWidth={1.6} aria-hidden />
            Student card
          </Button>
          {isHead && (
            <Button variant="secondary" onClick={onEdit}>
              Edit student
            </Button>
          )}
        </div>
      )}
    </header>
  );
};

type Line = { subject: SubjectOf; status: string; rate: number | null; classes: number; result?: Detail["results"][number] };

/** Every subject with who teaches it, how often the student was there, and the marks. */
const Subjects = ({ lines, minimum }: { lines: Line[]; minimum: number }) => (
  <Card className="overflow-hidden px-0! pb-2!">
    <h2 className="mb-2 px-5.5 font-medium max-sm:px-5">Subjects and teachers</h2>
    {lines.length === 0 ? (
      <p className="py-10 text-center text-sm text-muted">No subjects yet</p>
    ) : (
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-[13px] text-muted">
            <th scope="col" className="h-10 pl-5.5 text-left font-normal max-sm:pl-5">
              Subject
            </th>
            <th scope="col" className="px-3 text-left font-normal max-md:hidden">
              Teacher
            </th>
            <th scope="col" className="px-3 text-right font-normal">
              Attendance
            </th>
            <th scope="col" className="px-3 text-right font-normal max-sm:hidden">
              Marks
            </th>
            <th scope="col" className="pr-5.5 text-right font-normal max-sm:pr-5">
              Grade
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map(({ subject, status, rate, classes, result }, index) => {
            const short = rate !== null && rate < minimum;
            const teacher = subject.teacher ? <To to={`/teachers/${subject.teacher.id}`}>{subject.teacher.name}</To> : <span className="text-muted">No teacher yet</span>;
            return (
              <tr key={subject.id} className="border-t border-line">
                <td className="py-3 pr-2 pl-5.5 max-sm:pl-5">
                  <To to={`/subjects/${subject.id}`} className="rounded underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-muted">
                    {subject.name}
                  </To>
                  <span className="block text-[13px] leading-5 text-muted">
                    {subject.code}
                    {status !== "ENROLLED" && `, ${sentence(status).toLowerCase()}`}
                  </span>
                  <span className="block text-[13px] leading-5 text-text-2 md:hidden">{teacher}</span>
                  {result?.remarks && <span className="block text-[13px] leading-5 text-muted">{result.remarks}</span>}
                </td>
                <td className="px-3 max-md:hidden">{teacher}</td>
                <td className="w-36 px-3 text-right max-sm:w-24" title={`${plural(classes, "class", "classes")} so far`}>
                  {rate === null ? (
                    <span className="text-muted">–</span>
                  ) : (
                    <>
                      <span className={`tnum ${short ? "text-danger-text" : ""}`}>{rate}%</span>
                      <Meter value={rate} tone={short ? "absent" : "accent"} minimum={minimum} delay={index * 40} className="mt-1.5" />
                    </>
                  )}
                </td>
                <td className="tnum w-26 px-3 text-right whitespace-nowrap text-text-2 max-sm:hidden">{result ? `${result.marks} / ${result.totalMarks}` : "–"}</td>
                <td className={`tnum w-16 pr-5.5 text-right max-sm:pr-5 ${result?.grade === "F" ? "text-danger-text" : ""}`}>{result ? gradeLabel(result.grade) : <span className="text-muted">–</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    )}
  </Card>
);

const Found = ({ student }: { student: Detail }) => {
  const [editing, setEditing] = useState(false);
  const [showing, setShowing] = useState(false);
  const departmentPage = useDepartmentPage(student.department.id);
  const { attendances, results, enrollments, department, semester } = student;
  const { minimumAttendance } = department;
  const overall = attendanceRate(attendances);
  const average = averageOf(results.map(({ marks, totalMarks }) => (marks / totalMarks) * 100));

  const statuses = new Map(enrollments.map(({ subject, status }) => [subject.id, status]));
  const subjects = [...new Map([...enrollments, ...results].map(({ subject }) => [subject.id, subject])).values()];
  const lines = subjects.map((subject): Line => {
    const entries = attendances.filter(({ subjectId }) => subjectId === subject.id);
    return { subject, status: statuses.get(subject.id) ?? "COMPLETED", rate: attendanceRate(entries), classes: entries.length, result: results.find((result) => result.subject.id === subject.id) };
  });
  const subjectName = new Map(subjects.map(({ id: key, name }) => [key, name]));
  const teachers = [...new Map(enrollments.flatMap(({ subject: { teacher }, status }) => (teacher && status === "ENROLLED" ? [[teacher.id, teacher.name] as const] : [])))];

  return (
    <>
      <Profile student={student} onEdit={() => setEditing(true)} onCard={() => setShowing(true)} />

      <Place
        facts={[
          ["Department", <To to={departmentPage}>{department.name}</To>, department.head && `Head: ${department.head.name}`],
          ["Course", semester && <To to={`/courses/${semester.course.id}`}>{semester.course.name}</To>, semester?.course.code],
          ["Semester", semester && <To to={`/students?semesterId=${semester.id}`}>{semester.name}</To>, semester && sentence(semester.status)],
          [
            teachers.length === 1 ? "Teacher" : "Teachers",
            teachers.length > 0 && (
              <span className="flex flex-wrap gap-x-3">
                {teachers.map(([id, name]) => (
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
        <Stat label="Attendance" value={overall} unit="%">
          {overall !== null && (overall < minimumAttendance ? <span className="text-danger-text">Below the {minimumAttendance}% minimum</span> : `Minimum ${minimumAttendance}%`)}
        </Stat>
        <Stat label="Classes missed" value={attendances.filter(({ status }) => status === "ABSENT").length}>
          of {attendances.length}
        </Stat>
        <Stat label="Average result" value={average} unit="%">
          {results.length ? plural(results.length, "subject") : "No results yet"}
        </Stat>
        <Stat label="Subjects now" value={enrollments.filter(({ status }) => status === "ENROLLED").length} />
      </div>

      <div className="mt-3.5 grid items-start gap-3.5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-3.5">
          <Subjects lines={lines} minimum={minimumAttendance} />
          <Card>
            <h2 className="mb-4 font-medium">Attendance</h2>
            <MarkHistory days={attendances.map((entry) => ({ ...entry, subject: subjectName.get(entry.subjectId) ?? "Subject" }))} />
          </Card>
        </div>
        <Details
          facts={[
            ["Gender", sentence(student.gender)],
            ["Email", student.email],
            ["Phone", student.phone],
            ["Date of birth", student.dateOfBirth && day(student.dateOfBirth)],
            ["Address", student.address],
            ["Here since", day(student.createdAt)],
            ["Account", student.account !== undefined && <AccountLine account={student.account} />],
          ]}
        />
      </div>
      <Presence>{showing && <CardDialog card={studentCard(student)} onClose={() => setShowing(false)} />}</Presence>
      <Presence>{editing && <RecordForm config={resources.students} row={student} onClose={() => setEditing(false)} />}</Presence>
    </>
  );
};

/** Everything about one student: where they belong, who teaches them, and how they do. */
export const Student = () => {
  const { id = "" } = useParams();
  const query = useQuery({ queryKey: ["student", id], queryFn: () => api<{ data: Detail }>(`/students/${encodeURIComponent(id)}`).then(({ data }) => data) });
  if (query.isPending) return <Loading rows={8} />;
  return (
    <>
      <Back to="/students">Students</Back>
      {query.error ? <Failed error={query.error} retry={query.refetch} /> : <Found student={query.data} />}
    </>
  );
};

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, IdCard } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { studentCard } from "@shared/card";
import { day, gradeLabel, sentence } from "@shared/format";
import { attendanceRate, averageOf } from "@shared/marks";
import { resources } from "@shared/resources";
import type { AttendanceStatus, Grade, Id, Row } from "@shared/types";
import { Avatar, PhotoButton } from "../components/avatar";
import { BarList } from "../components/charts";
import { MarkHistory } from "../components/history";
import { CardDialog } from "../components/id-card";
import { Presence } from "../components/motion";
import { RecordForm } from "../components/record-form";
import { Stat } from "../components/stats";
import { Button, Card, Failed, Loading, StatusDot, useTitle, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useUser } from "../lib/hooks";
import { uploadPhoto } from "../lib/photo";

type Subject = { id: Id; name: string; code: string };
type Detail = Row & {
  name: string;
  registrationNumber: string;
  photoId: string | null;
  department: { name: string; minimumAttendance: number };
  semester: { name: string; course: { name: string } } | null;
  enrollments: { id: Id; status: string; subject: Subject }[];
  attendances: { id: Id; date: string; status: AttendanceStatus; subjectId: Id }[];
  results: { id: Id; marks: number; totalMarks: number; grade: Grade; remarks: string | null; subject: Subject }[];
};

/** Name, photo and status. Only the head of department changes them, and a photo chosen here is saved straight away. */
const Profile = ({ student, onEdit, onCard }: { student: Detail; onEdit: () => void; onCard: () => void }) => {
  const isHead = useUser().role === "hod";
  const toast = useToast();
  const [saving, setSaving] = useState<string | null>(null);
  useTitle(student.name);

  const save = async (dataUrl: string) => {
    setSaving(dataUrl);
    try {
      await uploadPhoto(`students/${student.id}`, dataUrl);
      await queryClient.invalidateQueries();
      toast("Photo saved", { saved: true });
    } catch (error) {
      toast((error as Error).message);
    } finally {
      setSaving(null);
    }
  };

  return (
    <header className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-4">
      {isHead ? <PhotoButton person={student} size={88} src={saving} onPick={save} /> : <Avatar person={student} size={88} />}
      <div className="mr-auto min-w-0">
        <h1 className="text-[30px] leading-9 font-medium tracking-[-0.025em]">{student.name}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 text-text-2">
          <span className="tnum">{student.registrationNumber}</span>
          {student.semester && (
            <span>
              {student.semester.name}, {student.semester.course.name}
            </span>
          )}
          <StatusDot tone={student.isActive ? "green" : "grey"}>{student.isActive ? "Active" : "Inactive"}</StatusDot>
        </p>
      </div>
      {isHead && (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCard}>
            <IdCard size={16} strokeWidth={1.6} aria-hidden />
            Student card
          </Button>
          <Button variant="secondary" onClick={onEdit}>
            Edit student
          </Button>
        </div>
      )}
    </header>
  );
};

export const Student = () => {
  const { id = "" } = useParams();
  const [editing, setEditing] = useState(false);
  const [showing, setShowing] = useState(false);
  const query = useQuery({ queryKey: ["student", id], queryFn: () => api<{ data: Detail }>(`/students/${encodeURIComponent(id)}`).then(({ data }) => data) });

  const back = (
    <Link to="/students" className="mt-3 mb-4 inline-flex items-center gap-2 rounded text-sm text-text-2 transition-colors duration-150 hover:text-text">
      <ArrowLeft size={16} strokeWidth={1.5} aria-hidden />
      Students
    </Link>
  );
  if (query.isPending) return <Loading rows={8} />;
  if (query.error)
    return (
      <>
        {back}
        <Failed error={query.error} retry={query.refetch} />
      </>
    );

  const student = query.data;
  const { attendances, results, enrollments } = student;
  const { minimumAttendance } = student.department;
  const overall = attendanceRate(attendances);
  const average = averageOf(results.map(({ marks, totalMarks }) => (marks / totalMarks) * 100));

  const subjects = [...new Map([...enrollments, ...results].map(({ subject }) => [subject.id, subject])).values()];
  const bySubject = subjects.flatMap((subject) => {
    const entries = attendances.filter(({ subjectId }) => subjectId === subject.id);
    const value = attendanceRate(entries);
    return value === null ? [] : [{ ...subject, value, detail: `${subject.name}: ${value}% of ${entries.length} classes` }];
  });
  const subjectName = new Map(subjects.map(({ id: key, name }) => [key, name]));

  const facts: [string, string | null | undefined][] = [
    ["Department", student.department.name],
    ["Gender", sentence(student.gender)],
    ["Email", student.email],
    ["Phone", student.phone],
    ["Date of birth", day(student.dateOfBirth)],
    ["Address", student.address],
    ["Here since", day(student.createdAt)],
  ];

  return (
    <>
      {back}
      <Profile student={student} onEdit={() => setEditing(true)} onCard={() => setShowing(true)} />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat label="Attendance" value={overall} unit="%">
          {overall !== null && (overall < minimumAttendance ? <span className="text-danger-text">Below the {minimumAttendance}% minimum</span> : `Minimum ${minimumAttendance}%`)}
        </Stat>
        <Stat label="Classes missed" value={attendances.filter(({ status }) => status === "ABSENT").length}>
          of {attendances.length}
        </Stat>
        <Stat label="Average result" value={average} unit="%">
          {results.length ? `${results.length} ${results.length === 1 ? "subject" : "subjects"}` : "No results yet"}
        </Stat>
        <Stat label="Subjects now" value={enrollments.filter(({ status }) => status === "ENROLLED").length} />
      </div>

      <div className="mt-4 grid items-start gap-3.5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-3.5">
          <Card>
            <h2 className="mb-4 font-medium">Attendance</h2>
            <MarkHistory days={attendances.map((entry) => ({ ...entry, subject: subjectName.get(entry.subjectId) ?? "Subject" }))} />
          </Card>

          <Card>
            <h2 className="mb-2 font-medium">Results</h2>
            {results.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No results yet</p>
            ) : (
              <table className="w-full">
                <thead className="sr-only">
                  <tr>
                    <th>Subject</th>
                    <th>Marks</th>
                    <th>Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map(({ id: key, subject, marks, totalMarks, grade, remarks }) => (
                    <tr key={key} className="border-b border-rule last:border-0">
                      <td className="h-13 py-2 pr-3">
                        <span className="mr-2 text-muted">{subject.code}</span>
                        {subject.name}
                        {remarks && <span className="block text-[13px] text-muted">{remarks}</span>}
                      </td>
                      <td className="tnum text-right whitespace-nowrap text-text-2">
                        {marks} / {totalMarks}
                      </td>
                      <td className={`w-12 text-right tnum ${grade === "F" ? "text-danger-text" : ""}`}>{gradeLabel(grade)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>

        <div className="space-y-3.5">
          {bySubject.length > 0 && (
            <Card>
              <h2 className="mb-4 font-medium">Attendance by subject</h2>
              <BarList items={bySubject} minimum={minimumAttendance} />
            </Card>
          )}
          <Card>
            <h2 className="mb-3 font-medium">Details</h2>
            <dl>
              {facts.map(([label, value]) =>
                value ? (
                  <div key={label} className="flex gap-4 py-1.5 text-sm">
                    <dt className="w-24 shrink-0 text-muted">{label}</dt>
                    <dd className="min-w-0 break-words">{value}</dd>
                  </div>
                ) : null
              )}
            </dl>
          </Card>
        </div>
      </div>
      <Presence>{showing && <CardDialog card={studentCard(student)} onClose={() => setShowing(false)} />}</Presence>
      <Presence>{editing && <RecordForm config={resources.students} row={student} onClose={() => setEditing(false)} />}</Presence>
    </>
  );
};

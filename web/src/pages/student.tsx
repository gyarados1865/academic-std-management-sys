import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { day, gradeLabel, monthOf, percent, sentence, shortDay, statusLabel } from "@shared/format";
import { attendanceRate, averageOf } from "@shared/marks";
import { resources } from "@shared/resources";
import type { AttendanceStatus, Grade, Id, Row } from "@shared/types";
import { PhotoButton } from "../components/avatar";
import { BarList } from "../components/charts";
import { Mark } from "../components/marks";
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
  department: { name: string };
  enrollments: { id: Id; status: string; subject: Subject }[];
  attendances: { id: Id; date: string; status: AttendanceStatus; subjectId: Id }[];
  results: { id: Id; marks: number; totalMarks: number; grade: Grade; remarks: string | null; subject: Subject }[];
};

/** Name, photo and status. A photo chosen here is saved straight away. */
const Profile = ({ student, onEdit }: { student: Detail; onEdit: () => void }) => {
  const toast = useToast();
  const [saving, setSaving] = useState<string | null>(null);
  useTitle(student.name);

  const save = async (dataUrl: string) => {
    setSaving(dataUrl);
    try {
      await uploadPhoto(student.id, dataUrl);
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
      <PhotoButton person={student} size={88} src={saving} onPick={save} />
      <div className="mr-auto min-w-0">
        <h1 className="text-[28px] leading-[34px] font-medium tracking-[-0.01em]">{student.name}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 text-text-2">
          <span className="font-mono text-[13px]">{student.registrationNumber}</span>
          <StatusDot tone={student.isActive ? "green" : "grey"}>{student.isActive ? "Active" : "Inactive"}</StatusDot>
        </p>
      </div>
      <Button variant="secondary" onClick={onEdit}>
        Edit student
      </Button>
    </header>
  );
};

export const Student = () => {
  const { id = "" } = useParams();
  const { minimumAttendance } = useUser();
  const [editing, setEditing] = useState(false);
  const query = useQuery({ queryKey: ["student", id], queryFn: () => api<{ data: Detail }>(`/students/${encodeURIComponent(id)}`).then(({ data }) => data) });

  const back = (
    <Link to="/students" className="mb-4 inline-flex items-center gap-2 rounded text-sm text-text-2 transition-colors duration-150 hover:text-text">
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
  const overall = attendanceRate(attendances);
  const average = averageOf(results.map(({ marks, totalMarks }) => (marks / totalMarks) * 100));

  const subjects = [...new Map([...enrollments, ...results].map(({ subject }) => [subject.id, subject])).values()];
  const bySubject = subjects.flatMap((subject) => {
    const entries = attendances.filter(({ subjectId }) => subjectId === subject.id);
    const value = attendanceRate(entries);
    return value === null ? [] : [{ ...subject, value, detail: `${subject.name}: ${value}% of ${entries.length} classes` }];
  });
  const months = Map.groupBy(attendances, ({ date }) => date.slice(0, 7));
  const subjectName = new Map(subjects.map(({ id: key, name }) => [key, name]));

  const facts: [string, string | null | undefined][] = [
    ["Department", student.department.name],
    ["Gender", sentence(student.gender)],
    ["Email", student.email],
    ["Phone", student.phone],
    ["Date of birth", day(student.dateOfBirth)],
    ["Address", student.address],
    ["Added", day(student.createdAt)],
  ];

  return (
    <>
      {back}
      <Profile student={student} onEdit={() => setEditing(true)} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Attendance" value={overall} unit="%">
          {overall !== null && (overall < minimumAttendance ? <span className="text-danger-text">Below your {minimumAttendance}% minimum</span> : `Minimum ${minimumAttendance}%`)}
        </Stat>
        <Stat label="Classes missed" value={attendances.filter(({ status }) => status === "ABSENT").length}>
          of {attendances.length}
        </Stat>
        <Stat label="Average result" value={average} unit="%">
          {results.length ? `${results.length} ${results.length === 1 ? "subject" : "subjects"}` : "No results yet"}
        </Stat>
        <Stat label="Subjects now" value={enrollments.filter(({ status }) => status === "ENROLLED").length} />
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <h2 className="mb-4 font-medium">Attendance</h2>
            {attendances.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No attendance yet</p>
            ) : (
              <div className="max-h-96 space-y-4 overflow-y-auto">
                {[...months].map(([month, entries]) => (
                  <div key={month} className="border-b border-rule pb-3 last:border-0">
                    <p className="mb-1 flex text-[13px] text-muted">
                      <span className="mr-auto">{monthOf(`${month}-01`)}</span>
                      <span className="tnum font-mono">{percent(attendanceRate(entries))}</span>
                    </p>
                    <ul className="flex flex-wrap gap-0.5">
                      {[...entries].reverse().map(({ id: key, date, status, subjectId }) => (
                        <li key={key} title={`${shortDay(date)}, ${subjectName.get(subjectId) ?? "Subject"}: ${statusLabel[status]}`}>
                          <Mark status={status} size={20} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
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
                        <span className="mr-2 font-mono text-[12px] text-muted">{subject.code}</span>
                        {subject.name}
                        {remarks && <span className="block text-[13px] text-muted">{remarks}</span>}
                      </td>
                      <td className="tnum text-right font-mono text-[13px] whitespace-nowrap text-text-2">
                        {marks} / {totalMarks}
                      </td>
                      <td className={`w-12 text-right font-mono ${grade === "F" ? "text-danger-text" : ""}`}>{gradeLabel(grade)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>

        <div className="space-y-4">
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
      <Presence>{editing && <RecordForm config={resources.students} row={student} onClose={() => setEditing(false)} />}</Presence>
    </>
  );
};

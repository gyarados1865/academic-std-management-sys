import { useQuery } from "@tanstack/react-query";
import { IdCard } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";

import { teacherCard } from "@shared/card";
import { day, percent, plural } from "@shared/format";
import { resources } from "@shared/resources";
import type { DepartmentOf, Id, RecordAccount, Row, SubjectOf } from "@shared/types";
import { AccountLine } from "../components/account-line";
import { Back, Details, Place, To, useDepartmentPage } from "../components/about";
import { Avatar, PhotoButton, usePhotoSaver } from "../components/avatar";
import { CardHead, Line } from "../components/board";
import { CardDialog } from "../components/id-card";
import { Presence } from "../components/motion";
import { RecordForm } from "../components/record-form";
import { BelowMinimum, Stat } from "../components/stats";
import { Button, Card, Failed, Loading, StatusDot, useTitle } from "../components/ui";
import { api } from "../lib/api";
import { useFigures, useUser } from "../lib/hooks";

type Detail = Row & {
  name: string;
  employeeId: string;
  photoId: string | null;
  email: string | null;
  department: DepartmentOf;
  subjects: (SubjectOf & { _count: { enrollments: number } })[];
  account?: RecordAccount;
};

const Found = ({ teacher }: { teacher: Detail }) => {
  const isHead = useUser().role === "hod";
  const [editing, setEditing] = useState(false);
  const [showing, setShowing] = useState(false);
  const { saving, save } = usePhotoSaver(`teachers/${teacher.id}`);
  const figures = useFigures({ teacherId: teacher.id }).data;
  const departmentPage = useDepartmentPage(teacher.department.id);
  useTitle(teacher.name);

  const person = { id: teacher.id, name: teacher.name, photoId: teacher.photoId, from: "teachers" as const };
  const leads = teacher.account?.role === "hod";
  const byId = new Map(figures?.compare.subjects?.map((group) => [group.id, group]));

  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-4">
        {isHead ? <PhotoButton person={person} size={88} src={saving} onPick={save} /> : <Avatar person={person} size={88} />}
        <div className="mr-auto min-w-0">
          <h1 className="text-[30px] leading-9 font-medium tracking-[-0.025em]">{teacher.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 text-text-2">
            <span className="tnum">{teacher.employeeId}</span>
            {leads && <span>Head of department</span>}
            <StatusDot tone={teacher.isActive ? "green" : "grey"}>{teacher.isActive ? "Active" : "Inactive"}</StatusDot>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setShowing(true)}>
            <IdCard size={16} strokeWidth={1.6} aria-hidden />
            Teacher card
          </Button>
          {isHead && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Edit teacher
            </Button>
          )}
        </div>
      </header>

      <Place
        facts={[
          ["Department", <To to={departmentPage}>{teacher.department.name}</To>, teacher.department.head && `Head: ${teacher.department.head.name}`],
          ["Designation", teacher.designation],
          ["Qualification", teacher.qualification],
          ["Joined", teacher.joiningDate && day(teacher.joiningDate)],
        ]}
      />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat label="Subjects" value={teacher.subjects.length} />
        <Stat label="Students" value={figures?.counts.students ?? null}>
          {Boolean(figures?.counts.students) && (
            <To to={`/students?teacherId=${teacher.id}`}>See them all</To>
          )}
        </Stat>
        <Stat label="Attendance" value={figures?.attendance.rate ?? null} unit="%">
          In their classes, last 12 months
        </Stat>
        <Stat label="Average result" value={figures?.results.average ?? null} unit="%">
          {Boolean(figures?.results.total) && `${percent(figures!.results.passRate)} passed`}
        </Stat>
      </div>

      <div className="mt-3.5 grid items-start gap-3.5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHead title="Teaches" />
          {teacher.subjects.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No subjects yet</p>
          ) : (
            <ul>
              {teacher.subjects.map(({ id, code, name, semester, _count }) => {
                const group = byId.get(id);
                return (
                  <Line
                    key={id}
                    to={`/subjects/${id}`}
                    title={
                      <>
                        <span className="mr-2 text-muted">{code}</span>
                        {name}
                      </>
                    }
                    note={`${semester.course.code}, ${semester.name}, ${plural(_count.enrollments, "student")}`}
                    value={percent(group?.rate ?? null)}
                    valueNote={group?.average != null ? `${group.average}% average` : "attendance"}
                    bad={group?.rate != null && group.rate < teacher.department.minimumAttendance}
                  />
                );
              })}
            </ul>
          )}
        </Card>
        <div className="space-y-3.5">
          <Details
            facts={[
              ["Email", teacher.email],
              ["Phone", teacher.phone],
              ["Address", teacher.address],
              ["Here since", day(teacher.createdAt)],
              ["Account", teacher.account !== undefined && <AccountLine account={teacher.account} />],
            ]}
          />
          {figures && <BelowMinimum data={figures} limit={5} more={`/analytics?teacher=${teacher.id}`} />}
        </div>
      </div>
      <Presence>{showing && <CardDialog card={teacherCard(teacher)} onClose={() => setShowing(false)} />}</Presence>
      <Presence>{editing && <RecordForm config={resources.teachers} row={teacher} onClose={() => setEditing(false)} />}</Presence>
    </>
  );
};

/** Everything about one teacher: where they work, what they teach, and how those classes do. */
export const Teacher = () => {
  const { id = "" } = useParams<{ id: Id }>();
  const query = useQuery({ queryKey: ["teacher", id], queryFn: () => api<{ data: Detail }>(`/teachers/${encodeURIComponent(id)}`).then(({ data }) => data) });
  if (query.isPending) return <Loading rows={8} />;
  return (
    <>
      <Back to="/teachers">Teachers</Back>
      {query.error ? <Failed error={query.error} retry={query.refetch} /> : <Found teacher={query.data} />}
    </>
  );
};

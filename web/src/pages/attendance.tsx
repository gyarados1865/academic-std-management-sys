import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { longDay, today } from "@shared/format";
import { type Marks, defaultSubject } from "@shared/marks";
import type { AttendanceStatus, Register } from "@shared/types";
import { MarkKey, RegisterGrid } from "../components/register";
import { NoSubjects, NobodyEnrolled, SubjectPicker } from "../components/subject-picker";
import { Tabs, attendanceTabs } from "../components/tabs";
import { Button, Card, Failed, Input, Loading, Notice, PageHeader, useToast } from "../components/ui";
import { Unsaved } from "../components/unsaved";
import { api, queryClient } from "../lib/api";
import { useOptions, useSubmit, useUrlState, useUser } from "../lib/hooks";

const Sheet = ({ register }: { register: Register }) => {
  const canMark = useUser().role === "teacher";
  const toast = useToast();
  const { students, days, date, subject } = register;

  const saved: Marks = Object.fromEntries(students.map(({ id, marks }) => [id, marks[date]]));
  const [changes, setChanges] = useState<Marks>({});
  const marks = { ...saved, ...changes };
  const marked = students.filter(({ id }) => marks[id]).length;
  const dirty = students.some(({ id }) => marks[id] !== saved[id]);

  const { submit, busy, message } = useSubmit(async () => {
    const entries = students.flatMap(({ id }) => (marks[id] ? [{ studentId: id, status: marks[id] }] : []));
    await api("/register", { method: "PUT", body: { subjectId: subject.id, date, marks: entries } });
    await queryClient.invalidateQueries();
    setChanges({});
    toast(`Register saved for ${longDay(date)}`, { saved: true });
  });

  const markRest = () => setChanges((all) => ({ ...Object.fromEntries(students.filter(({ id }) => !marks[id]).map(({ id }) => [id, "PRESENT" as const])), ...all }));
  const onMark = (id: string, status: AttendanceStatus) => setChanges((all) => ({ ...all, [id]: status }));

  return (
    <Card className="overflow-clip p-0!">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-rule px-5.5 py-4 max-md:px-4">
        <div className="mr-auto">
          <h2 className="font-medium">{longDay(date)}</h2>
          <p className="tnum text-[13px] text-muted">
            {marked} of {students.length} marked
            {!canMark && `, taught by ${subject.teacher?.name ?? "nobody yet"}`}
          </p>
        </div>
        <div className="max-md:hidden">
          <MarkKey />
        </div>
        {canMark && marked < students.length && (
          <Button variant="secondary" onClick={markRest}>
            {marked ? "Mark the rest present" : "Mark all present"}
          </Button>
        )}
      </div>
      <RegisterGrid days={days} date={date} students={students} marks={marks} minimum={subject.minimumAttendance} onMark={canMark ? onMark : undefined} />
      {canMark && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-line bg-card px-5.5 py-3 max-lg:bottom-[calc(72px+env(safe-area-inset-bottom))] max-md:px-4">
          <p className="mr-auto text-[13px] text-muted max-md:hidden">
            Click a mark to change it, or press <kbd className="keycap">P</kbd>, <kbd className="keycap">L</kbd> or{" "}
            <kbd className="keycap">A</kbd>
          </p>
          {message && <Notice>{message}</Notice>}
          <Button disabled={!dirty} busy={busy} onClick={() => submit()} className="max-md:h-11! max-md:flex-1">
            {busy ? "Saving" : dirty || !marked ? "Save register" : "Saved"}
          </Button>
        </div>
      )}
      <Unsaved when={dirty && !busy} what="The marks you changed on this register haven't been saved." />
    </Card>
  );
};

export const Attendance = () => {
  const { role } = useUser();
  const url = useUrlState();
  const options = useOptions();
  const subjectId = url.get("subject") || defaultSubject(options.data);
  const date = url.get("date") || today();

  const register = useQuery({
    queryKey: ["register", subjectId, date],
    queryFn: () => api<{ data: Register }>("/register", { query: { subjectId, date } }).then(({ data }) => data),
    enabled: Boolean(subjectId),
  });

  return (
    <>
      <PageHeader title="Attendance">
        <Tabs items={attendanceTabs} />
      </PageHeader>
      {options.isPending ? (
        <Loading />
      ) : options.error ? (
        <Failed error={options.error} retry={options.refetch} />
      ) : options.data.subjects.length === 0 ? (
        <NoSubjects role={role} />
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,320px)_180px]">
            <SubjectPicker options={options.data} value={subjectId} onChange={(subject) => url.set({ subject })} />
            <Input label="Date" type="date" value={date} max={today()} onChange={(event) => event.target.value && url.set({ date: event.target.value })} />
          </div>
          {register.isPending ? (
            <Card>
              <Loading rows={10} />
            </Card>
          ) : register.error ? (
            <Card>
              <Failed error={register.error} retry={register.refetch} />
            </Card>
          ) : register.data.students.length === 0 ? (
            <Card>
              <NobodyEnrolled />
            </Card>
          ) : (
            <Sheet key={`${subjectId} ${date}`} register={register.data} />
          )}
        </>
      )}
    </>
  );
};

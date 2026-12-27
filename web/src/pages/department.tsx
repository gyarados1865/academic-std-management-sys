import { Building2 } from "lucide-react";
import { useState } from "react";

import { number } from "@shared/format";
import type { OwnDepartment } from "@shared/types";
import { CardHead } from "../components/board";
import { Drawing } from "../components/drawing";
import { JoinDepartment } from "../components/join-department";
import { Presence } from "../components/motion";
import { Section, form } from "../components/section";
import { Button, Card, Confirm, Failed, Input, Loading, Notice, PageHeader, StatusDot, Textarea, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useDepartment, useSubmit, useTeacherHome, useUser } from "../lib/hooks";

/** The same fields for setting a department up and for changing it later. */
const DetailsForm = ({ department }: { department?: OwnDepartment }) => {
  const toast = useToast();
  const [values, setValues] = useState({
    name: department?.name ?? "",
    code: department?.code ?? "",
    description: department?.description ?? "",
    minimumAttendance: String(department?.minimumAttendance ?? 75),
  });
  const { submit, busy, fields, message } = useSubmit(async () => {
    await api("/department", { method: department ? "PATCH" : "POST", body: { ...values, minimumAttendance: Number(values.minimumAttendance) } });
    await queryClient.invalidateQueries();
    toast(department ? "Changes saved" : "Your department is ready", { saved: true });
  });
  const field = (name: keyof typeof values) => ({
    value: values[name],
    onChange: (event: { target: { value: string } }) => setValues({ ...values, [name]: event.target.value }),
    error: fields[name],
  });

  return (
    <form {...form(submit)} className="space-y-5">
      <Input label="Name" {...field("name")} hint="Like Computer Science" minLength={2} maxLength={120} required autoFocus={!department} />
      <Input label="Code" {...field("code")} hint="Short and unique, like CS" minLength={2} maxLength={20} required />
      <Textarea label="Description" {...field("description")} hint="Students and teachers see it when they choose a department" maxLength={1000} rows={2} optional />
      <Input
        label="Minimum attendance, percent"
        type="number"
        min={1}
        max={100}
        step={1}
        {...field("minimumAttendance")}
        hint="Students below this get a warning, and are listed for you and their teachers"
        className="max-w-32"
        required
      />
      {message && !Object.keys(fields).length && <Notice>{message}</Notice>}
      <Button type="submit" busy={busy}>
        {department ? "Save changes" : "Set up department"}
      </Button>
    </form>
  );
};

/** The first thing a head of department sees. */
export const NewDepartment = () => (
  <>
    <PageHeader title="Set up your department" note="Its courses, teachers and students come next" />
    <div className="grid items-center gap-x-10 xl:grid-cols-[minmax(0,640px)_minmax(0,1fr)]">
      <div>
        <Card className="p-7! max-sm:p-5!">
          <DetailsForm />
        </Card>
        <p className="mt-4 text-sm text-text-2">Taking over a department that is already here? Ask an admin to hand it to you, with everything in it.</p>
      </div>
      <Drawing name="school" className="mx-auto w-full max-w-76 max-xl:hidden" />
    </div>
  </>
);

const Data = ({ department }: { department: OwnDepartment }) => {
  const toast = useToast();
  const [clearing, setClearing] = useState(false);
  const { teachers, students, courses } = department._count;
  const empty = !teachers && !students && !courses;

  const download = useSubmit(async () => {
    const records = await api<Record<string, unknown>>("/department/export");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(records, null, 2)], { type: "application/json" }));
    link.download = `sms-export-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  });
  const sample = useSubmit(async () => {
    await api("/department/sample-data", { method: "POST" });
    await queryClient.invalidateQueries();
    toast("Sample data added");
  });

  return (
    <Section title="Records" note="Other departments can't see them, and admins only see totals. Teachers reach the subjects you give them. Photos aren't part of the download">
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" busy={download.busy} onClick={() => download.submit()}>
          Download everything
        </Button>
        {empty ? (
          <Button variant="secondary" busy={sample.busy} onClick={() => sample.submit()}>
            Add sample data
          </Button>
        ) : (
          <Button variant="danger" onClick={() => setClearing(true)}>
            Clear department
          </Button>
        )}
      </div>
      {(download.message || sample.message) && (
        <div className="mt-4">
          <Notice>{download.message || sample.message}</Notice>
        </div>
      )}
      <Presence>
        {clearing && (
          <Confirm
            title={`Clear ${department.name}?`}
            action="Clear department"
            body="Every course, semester, subject, teacher, student, attendance mark and result in your department will be deleted for good. The department itself and everyone's accounts stay. Download a copy first if you might need it."
            onClose={() => setClearing(false)}
            onConfirm={async () => {
              const { data } = await api<{ data: { count: number } }>("/department/clear", { method: "POST", body: { confirm: "DELETE" } });
              await queryClient.invalidateQueries();
              toast(`${number(data.count)} records deleted`);
            }}
          />
        )}
      </Presence>
    </Section>
  );
};

const Settings = () => {
  const { data, isPending, error, refetch } = useDepartment();
  if (isPending) return <Loading rows={8} />;
  if (error) return <Failed error={error} retry={refetch} />;
  if (!data) return null;
  return (
    <div className="mx-auto max-w-240">
      <PageHeader title={data.name} />
      <div className="space-y-3.5">
        <Section title="Details" note="You are the head of this department">
          <DetailsForm key={data.id} department={data} />
        </Section>
        <Data department={data} />
      </div>
    </div>
  );
};

/** Where a teacher works, and where else they could. */
const Places = () => {
  const { data, isPending, error, refetch } = useTeacherHome();
  if (isPending) return <Loading rows={6} />;
  if (error) return <Failed error={error} retry={refetch} />;
  return (
    <div className="mx-auto max-w-200">
      <PageHeader title="Department" />
      <div className="space-y-3.5">
        {data.records.map(({ id, department, employeeId, designation, isActive }) => (
          <Card key={id}>
            <CardHead title={department.name} note={department.head ? `${department.code}, headed by ${department.head}` : `${department.code}, no head at the moment`}>
              <StatusDot tone={isActive ? "green" : "grey"}>{isActive ? "Teaching" : "Not teaching"}</StatusDot>
            </CardHead>
            <dl className="flex flex-wrap items-center gap-x-10 gap-y-3 border-t border-rule pt-4">
              <Building2 size={18} strokeWidth={1.6} className="text-muted" aria-hidden />
              <div>
                <dt className="text-[13px] text-muted">Employee ID</dt>
                <dd className="tnum">{employeeId}</dd>
              </div>
              {designation && (
                <div>
                  <dt className="text-[13px] text-muted">Designation</dt>
                  <dd>{designation}</dd>
                </div>
              )}
            </dl>
          </Card>
        ))}
        <JoinDepartment home={data} />
      </div>
    </div>
  );
};

export const Department = () => (useUser().role === "hod" ? <Settings /> : <Places />);

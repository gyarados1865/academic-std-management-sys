import { number } from "@shared/format";
import type { OwnDepartment } from "@shared/types";
import { Stack } from "expo-router";
import { useState } from "react";

import { CardHead } from "@/components/board";
import { Input } from "@/components/fields";
import { JoinDepartment } from "@/components/join-department";
import { Confirm } from "@/components/sheet";
import { useToast } from "@/components/toast";
import { Button, Card, Facts, Failed, Loading, Notice, Page, Section, StatusDot } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useDepartment, useSubmit, useTeacherHome, useUser } from "@/lib/hooks";
import { canShare, shareFile } from "@/lib/share";

/** Its name, its code and its head are up to the admins. */
const DepartmentForm = ({ department }: { department: OwnDepartment }) => {
  const toast = useToast();
  const saved = {
    description: department.description ?? "",
    minimumAttendance: String(department.minimumAttendance),
  };
  const [values, setValues] = useState(saved);
  const minimum = Number(values.minimumAttendance);
  const valid = Number.isInteger(minimum) && minimum >= 1 && minimum <= 100;
  const same = (Object.keys(saved) as (keyof typeof saved)[]).every((key) => saved[key] === values[key]);

  const { submit, busy, fields, message } = useSubmit(async () => {
    await api("/department", { method: "PATCH", body: { ...values, minimumAttendance: minimum } });
    await queryClient.invalidateQueries();
    toast("Changes saved", { saved: true });
  });
  const field = (name: keyof typeof values) => ({ value: values[name], onChangeText: (text: string) => setValues({ ...values, [name]: text }), error: fields[name] });

  return (
    <>
      <Input label="Description" {...field("description")} hint="Students and teachers see it when they choose a department" maxLength={1000} multiline optional />
      <Input
        label="Minimum attendance, percent"
        {...field("minimumAttendance")}
        error={fields.minimumAttendance ?? (valid ? undefined : "Enter a whole number from 1 to 100")}
        hint="Students below this get a warning, and are listed for you and their teachers"
        keyboardType="number-pad"
        tnum
      />
      {message && !Object.keys(fields).length ? <Notice>{message}</Notice> : null}
      <Button busy={busy} disabled={!valid || same} onPress={() => submit()}>
        Save changes
      </Button>
    </>
  );
};

const shareExport = async () =>
  shareFile(`sms-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await api<Record<string, unknown>>("/department/export"), null, 2), { title: "Save the records", mimeType: "application/json", UTI: "public.json" });

const Data = ({ department }: { department: OwnDepartment }) => {
  const toast = useToast();
  const [clearing, setClearing] = useState(false);
  const { teachers, students, courses } = department._count;
  const download = useSubmit(shareExport);
  const sample = useSubmit(async () => {
    await api("/department/sample-data", { method: "POST" });
    await queryClient.invalidateQueries();
    toast("Sample data added");
  });
  return (
    <Section title="Records" note="Other departments can't see them. Admins can look, but not change them. Teachers reach the subjects you give them. Photos aren't part of the download">
      {canShare && (
        <Button variant="secondary" busy={download.busy} onPress={() => download.submit()}>
          Download everything
        </Button>
      )}
      {!teachers && !students && !courses ? (
        <Button variant="secondary" busy={sample.busy} onPress={() => sample.submit()}>
          Add sample data
        </Button>
      ) : (
        <Button variant="danger" onPress={() => setClearing(true)}>
          Clear department
        </Button>
      )}
      {download.message || sample.message ? <Notice>{download.message || sample.message}</Notice> : null}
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
    </Section>
  );
};

const Settings = () => {
  const { data, error, refetch, isRefetching } = useDepartment();
  return (
    <Page refresh={refetch} refreshing={isRefetching}>
      {data ? (
        <>
          <Stack.Screen options={{ title: data.name }} />
          <Section title="Details" note={`You are the head of this department. Its code is ${data.code}. Only an admin can change the name, the code or the head`}>
            <DepartmentForm key={data.id} department={data} />
          </Section>
          <Data department={data} />
        </>
      ) : error ? (
        <Failed error={error} retry={refetch} />
      ) : (
        <Loading rows={8} />
      )}
    </Page>
  );
};

/** Where a teacher works, and where else they could. */
const Places = () => {
  const { data, error, refetch, isRefetching } = useTeacherHome();
  return (
    <Page refresh={refetch} refreshing={isRefetching}>
      {data ? (
        <>
          {data.records.map(({ id, department, employeeId, designation, isActive }) => (
            <Card key={id}>
              <CardHead title={department.name} note={department.head ? `${department.code}, headed by ${department.head}` : `${department.code}, no head at the moment`}>
                <StatusDot tone={isActive ? "green" : "grey"}>{isActive ? "Teaching" : "Not teaching"}</StatusDot>
              </CardHead>
              <Facts items={[["Employee ID", employeeId], ...(designation ? [["Designation", designation] as [string, string]] : [])]} />
            </Card>
          ))}
          <JoinDepartment home={data} />
        </>
      ) : error ? (
        <Failed error={error} retry={refetch} />
      ) : (
        <Loading rows={6} />
      )}
    </Page>
  );
};

export default function Department() {
  return useUser().role === "hod" ? <Settings /> : <Places />;
}

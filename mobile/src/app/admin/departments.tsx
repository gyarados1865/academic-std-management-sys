import { day, plural } from "@shared/format";
import { headChoices, headWords } from "@shared/heads";
import type { AdminDepartment, AdminDepartments as Data, Candidate } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { refreshAccounts } from "@/components/approval";
import { Avatar } from "@/components/avatar";
import { Input, Select } from "@/components/fields";
import { Confirm, Sheet } from "@/components/sheet";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Card, Empty, Failed, Loading, Notice, Page, StatusDot } from "@/components/ui";
import { api } from "@/lib/api";
import { useSubmit } from "@/lib/hooks";

const named = ({ id, name, email }: Pick<Candidate, "id" | "name" | "email">, note = ""): [string, string] => [id, `${name}, ${email}${note}`];

/** Adds a department, or changes one. Its head is chosen among the teachers. */
const DepartmentSheet = ({ department, teachers, onClose }: { department: AdminDepartment | null; teachers: Candidate[]; onClose: () => void }) => {
  const toast = useToast();
  const head = department?.head ?? null;
  const [name, setName] = useState(department?.name ?? "");
  const [code, setCode] = useState(department?.code ?? "");
  const [headId, setHeadId] = useState(head?.id ?? "");
  const { here, others } = headChoices(department, teachers);
  const { submit, busy, fields, message } = useSubmit(async () => {
    await api(`/admin/departments${department ? `/${department.id}` : ""}`, { method: department ? "PATCH" : "POST", body: { name, code, headId: headId || null } });
    await refreshAccounts();
    const chosen = headId !== (head?.id ?? "") && teachers.find(({ id }) => id === headId);
    toast(chosen ? `${chosen.name} now runs ${name}` : department ? "Changes saved" : `${name} added`, { saved: true });
    onClose();
  });
  const same = department && name === department.name && code === department.code && headId === (head?.id ?? "");
  return (
    <Sheet
      title={department?.name ?? "Add a department"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button busy={busy} disabled={Boolean(same) || name.trim().length < 2 || code.trim().length < 2} onPress={() => submit()}>
            {department ? "Save" : "Add department"}
          </Button>
        </>
      }
    >
      <Input label="Name" value={name} onChangeText={setName} error={fields.name} hint="Like Computer Science" maxLength={100} />
      <Input label="Code" value={code} onChangeText={setCode} error={fields.code} hint="Short and unique, like CS" maxLength={20} autoCapitalize="characters" autoCorrect={false} />
      <Select
        label="Head of department"
        value={headId}
        choices={[["", "Nobody for now"], ...(head ? [named(head)] : []), ...here.map((teacher) => named(teacher, " (teaches here)")), ...others.map((teacher) => named(teacher))]}
        onChange={setHeadId}
        error={fields.headId}
        hint={!teachers.length && !head ? headWords.nobody : head && headId !== head.id ? headWords.replaces(head.name) : undefined}
      />
      <Text size="sm" tone="text2">
        {headWords.does}
      </Text>
      {message && !Object.keys(fields).length ? <Notice>{message}</Notice> : null}
    </Sheet>
  );
};

/** Who runs which department. Each one opens down to its subjects. */
export default function AdminDepartments() {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<AdminDepartment | "new" | null>(null);
  const [removing, setRemoving] = useState<AdminDepartment | null>(null);
  const query = useQuery({ queryKey: ["admin", "departments"], queryFn: () => api<{ data: Data }>("/admin/departments").then(({ data }) => data) });
  if (!query.data) return <Page>{query.error ? <Failed error={query.error} retry={query.refetch} /> : <Loading rows={8} />}</Page>;
  const { departments, teachers } = query.data;

  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching}>
      <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
        Add each one and choose a teacher as its head. Open one to see its courses, people and results
      </Text>
      {departments.length > 0 && <Button onPress={() => setEditing("new")}>Add department</Button>}
      {departments.length === 0 && (
        <Card>
          <Empty drawing="school" title="No departments yet" action={<Button onPress={() => setEditing("new")}>Add department</Button>}>
            Add the first one, and choose a teacher as its head. They set up the courses, semesters and subjects.
          </Empty>
        </Card>
      )}
      {departments.map((department) => {
        const { id, name, code, head, totals, createdAt } = department;
        const empty = Object.values(totals).every((count) => count === 0);
        return (
          <Card key={id} style={{ gap: 14 }}>
            <View>
              <Text medium size="lg">
                {name}
              </Text>
              <Text size="sm" tone="muted">
                {code}, since {day(createdAt)}
              </Text>
              <Text size="sm" tnum tone="text2">
                {`${plural(totals.students, "student")}, ${plural(totals.teachers, "teacher")}, ${plural(totals.courses, "course")}, ${plural(totals.subjects, "subject")}`}
              </Text>
            </View>
            {head ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Avatar person={{ ...head, from: "users" }} size={42} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1}>{head.name}</Text>
                  <Text size="sm" tone={head.suspendedAt ? "danger" : "muted"} numberOfLines={1}>
                    {head.suspendedAt ? "Suspended" : head.email}
                  </Text>
                </View>
              </View>
            ) : (
              <StatusDot tone="amber">Needs a head</StatusDot>
            )}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button small variant="secondary" label={`Open ${name}`} onPress={() => router.push(`/departments/${id}`)}>
                Open
              </Button>
              <Button small variant={head ? "secondary" : "primary"} label={head ? `Change ${name}` : `Choose the head of ${name}`} onPress={() => setEditing(department)}>
                {head ? "Change" : "Choose a head"}
              </Button>
              {empty && (
                <Button small variant="quiet" label={`Delete ${name}`} onPress={() => setRemoving(department)}>
                  Delete
                </Button>
              )}
            </View>
          </Card>
        );
      })}
      {editing && <DepartmentSheet department={editing === "new" ? null : editing} teachers={teachers} onClose={() => setEditing(null)} />}
      {removing && (
        <Confirm
          title={`Delete ${removing.name}?`}
          action="Delete department"
          body={`It has no records.${removing.head ? ` ${headWords.replaces(removing.head.name)}.` : ""}`}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await api(`/admin/departments/${removing.id}`, { method: "DELETE" });
            await refreshAccounts();
            toast("Department deleted");
          }}
        />
      )}
    </Page>
  );
}

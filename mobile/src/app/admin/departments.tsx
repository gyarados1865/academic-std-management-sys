import { day, plural } from "@shared/format";
import type { AdminDepartment, AdminDepartments as Data } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";

import { refreshAccounts } from "@/components/approval";
import { Avatar } from "@/components/avatar";
import { Select } from "@/components/fields";
import { Confirm, Sheet } from "@/components/sheet";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Card, Empty, Failed, Loading, Notice, Page, StatusDot } from "@/components/ui";
import { api } from "@/lib/api";
import { useSubmit } from "@/lib/hooks";

const HeadSheet = ({ department, free, onClose }: { department: AdminDepartment; free: Data["free"]; onClose: () => void }) => {
  const toast = useToast();
  const { head } = department;
  const [headId, setHeadId] = useState(head?.id ?? "");
  const { submit, busy, message } = useSubmit(async () => {
    await api(`/admin/departments/${department.id}`, { method: "PATCH", body: { headId: headId || null } });
    await refreshAccounts();
    toast(headId ? `${free.find(({ id }) => id === headId)?.name ?? "They"} now runs ${department.name}` : `${department.name} has no head now`, { saved: Boolean(headId) });
    onClose();
  });
  return (
    <Sheet
      title={`Head of ${department.name}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button busy={busy} disabled={headId === (head?.id ?? "")} onPress={() => submit()}>
            Save
          </Button>
        </>
      }
    >
      <Text tone="text2">
        The head gets everything the department keeps: its courses, teachers, students and their marks.{head ? " The one before loses it, and keeps their account." : ""}
      </Text>
      <Select label="Head of department" value={headId} choices={[["", "Nobody for now"], ...[...(head ? [head] : []), ...free].map(({ id, name, email }): [string, string] => [id, `${name}, ${email}`])]} onChange={setHeadId} />
      {!free.length && (
        <Text size="sm" tone="text2">
          Nobody else is free. A new head signs up in the HOD portal, or you change someone's portal under Users.
        </Text>
      )}
      {message ? <Notice>{message}</Notice> : null}
    </Sheet>
  );
};

/** Who runs which department. Its records stay closed to admins. */
export default function AdminDepartments() {
  const toast = useToast();
  const [choosing, setChoosing] = useState<AdminDepartment | null>(null);
  const [removing, setRemoving] = useState<AdminDepartment | null>(null);
  const query = useQuery({ queryKey: ["admin", "departments"], queryFn: () => api<{ data: Data }>("/admin/departments").then(({ data }) => data) });
  if (!query.data) return <Page>{query.error ? <Failed error={query.error} retry={query.refetch} /> : <Loading rows={8} />}</Page>;
  const { departments, free } = query.data;

  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching}>
      <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
        {free.length ? `${plural(free.length, "head")} without a department: ${free.map(({ name }) => name).join(", ")}` : "Choose who runs each one. What's inside stays with its head, teachers and students"}
      </Text>
      {departments.length === 0 && (
        <Card>
          <Empty drawing="school" title="No departments yet">
            A head of department sets theirs up after you approve their account.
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
              <Button small variant={head ? "secondary" : "primary"} label={`${head ? "Change" : "Choose"} the head of ${name}`} onPress={() => setChoosing(department)}>
                {head ? "Change head" : "Choose a head"}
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
      {choosing && <HeadSheet department={choosing} free={free} onClose={() => setChoosing(null)} />}
      {removing && (
        <Confirm
          title={`Delete ${removing.name}?`}
          action="Delete department"
          body="It has no records. Its head keeps their account and can set up another one."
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

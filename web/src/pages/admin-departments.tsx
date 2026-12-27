import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { day, number } from "@shared/format";
import type { AdminDepartment, AdminDepartments as Data } from "@shared/types";
import { PersonLine } from "../components/avatar";
import { Presence } from "../components/motion";
import { form } from "../components/section";
import { Button, Card, Confirm, Dialog, DialogActions, DialogBody, Empty, Failed, Loading, Notice, PageHeader, Select, StatusDot, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useSubmit } from "../lib/hooks";

const refresh = () => queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === "admin" || queryKey[1] === "admin/users" });
const plural = (count: number, one: string) => `${number(count)} ${count === 1 ? one : `${one}s`}`;

const HeadDialog = ({ department, free, onClose }: { department: AdminDepartment; free: Data["free"]; onClose: () => void }) => {
  const toast = useToast();
  const { head } = department;
  const [headId, setHeadId] = useState(head?.id ?? "");
  const { submit, busy, message } = useSubmit(async () => {
    await api(`/admin/departments/${department.id}`, { method: "PATCH", body: { headId: headId || null } });
    await refresh();
    toast(headId ? `${free.find(({ id }) => id === headId)?.name ?? "They"} now runs ${department.name}` : `${department.name} has no head now`, { saved: Boolean(headId) });
    onClose();
  });
  return (
    <Dialog title={`Head of ${department.name}`} onClose={onClose}>
      <form {...form(submit)} className="contents">
        <DialogBody>
          <div className="space-y-5">
            <p className="text-text-2">The head gets everything the department keeps: its courses, teachers, students and their marks. {head && "The one before loses it, and keeps their account."}</p>
            <Select label="Head of department" value={headId} onChange={(event) => setHeadId(event.target.value)}>
              <option value="">Nobody for now</option>
              {[...(head ? [head] : []), ...free].map(({ id, name, email }) => (
                <option key={id} value={id}>
                  {name}, {email}
                </option>
              ))}
            </Select>
            {!free.length && (
              <p className="text-sm text-text-2">
                Nobody else is free. A new head signs up in the HOD portal, or you change someone's portal under <Link to="/admin/users">Users</Link>.
              </p>
            )}
            {message && <Notice>{message}</Notice>}
          </div>
        </DialogBody>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy} disabled={headId === (head?.id ?? "")}>
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

/** Who runs which department. Its records stay closed to admins. */
export const AdminDepartments = () => {
  const toast = useToast();
  const [choosing, setChoosing] = useState<AdminDepartment | null>(null);
  const [removing, setRemoving] = useState<AdminDepartment | null>(null);
  const query = useQuery({ queryKey: ["admin", "departments"], queryFn: () => api<{ data: Data }>("/admin/departments").then(({ data }) => data) });
  if (query.isPending) return <Loading rows={8} />;
  if (query.error) return <Failed error={query.error} retry={query.refetch} />;
  const { departments, free } = query.data;

  return (
    <>
      <PageHeader title="Departments" note="Choose who runs each one. What's inside stays with its head, teachers and students" />
      {free.length > 0 && (
        <p className="mb-4 text-sm text-text-2">
          {plural(free.length, "head")} without a department: <span className="text-text">{free.map(({ name }) => name).join(", ")}</span>
        </p>
      )}
      <Card className="overflow-hidden p-0!">
        {departments.length === 0 ? (
          <Empty drawing="school" title="No departments yet">
            A head of department sets theirs up after you approve their account.
          </Empty>
        ) : (
          <ul>
            {departments.map((department) => {
              const { id, name, code, head, totals, createdAt } = department;
              const empty = Object.values(totals).every((count) => count === 0);
              return (
                <li key={id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-rule px-5.5 py-4 last:border-0 max-sm:px-4">
                  <span className="min-w-0 flex-1 basis-64">
                    <span className="block truncate font-medium">{name}</span>
                    <span className="block text-[13px] leading-5 text-muted">
                      {code}, since {day(createdAt)}
                    </span>
                    <span className="tnum block text-[13px] leading-5 text-text-2">
                      {plural(totals.students, "student")}, {plural(totals.teachers, "teacher")}, {plural(totals.subjects, "subject")}
                    </span>
                  </span>
                  <span className="min-w-0 basis-64 max-sm:basis-full">
                    {head ? (
                      <PersonLine person={{ ...head, from: "users" }} size={36}>
                        <span className="block truncate">{head.name}</span>
                        <span className={`block truncate text-[13px] leading-5 ${head.suspendedAt ? "text-danger-text" : "text-muted"}`}>{head.suspendedAt ? "Suspended" : head.email}</span>
                      </PersonLine>
                    ) : (
                      <StatusDot tone="amber">Needs a head</StatusDot>
                    )}
                  </span>
                  <span className="flex gap-2">
                    {empty && (
                      <Button variant="quiet" onClick={() => setRemoving(department)}>
                        Delete
                      </Button>
                    )}
                    <Button variant={head ? "secondary" : "primary"} onClick={() => setChoosing(department)}>
                      {head ? "Change head" : "Choose a head"}
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Presence>{choosing && <HeadDialog department={choosing} free={free} onClose={() => setChoosing(null)} />}</Presence>
      <Presence>
        {removing && (
          <Confirm
            title={`Delete ${removing.name}?`}
            action="Delete department"
            body="It has no records. Its head keeps their account and can set up another one."
            onClose={() => setRemoving(null)}
            onConfirm={async () => {
              await api(`/admin/departments/${removing.id}`, { method: "DELETE" });
              await refresh();
              toast("Department deleted");
            }}
          />
        )}
      </Presence>
    </>
  );
};

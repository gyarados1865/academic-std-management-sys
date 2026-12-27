import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { day, plural } from "@shared/format";
import { headChoices, headWords } from "@shared/heads";
import type { AdminDepartment, AdminDepartments as Data, Candidate } from "@shared/types";
import { refreshAccounts } from "../components/approval";
import { PersonLine } from "../components/avatar";
import { Presence } from "../components/motion";
import { form } from "../components/section";
import { Button, Card, Confirm, Dialog, DialogActions, DialogBody, Empty, Failed, Input, Loading, Notice, PageHeader, Select, StatusDot, useToast } from "../components/ui";
import { api } from "../lib/api";
import { useSubmit } from "../lib/hooks";

const options = (people: Pick<Candidate, "id" | "name" | "email">[]) =>
  people.map(({ id, name, email }) => (
    <option key={id} value={id}>
      {name}, {email}
    </option>
  ));

/** Adds a department, or changes one. Its head is chosen among the teachers. */
const DepartmentDialog = ({ department, teachers, onClose }: { department: AdminDepartment | null; teachers: Candidate[]; onClose: () => void }) => {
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
    <Dialog title={department?.name ?? "Add a department"} onClose={onClose}>
      <form {...form(submit)} className="contents">
        <DialogBody>
          <div className="space-y-5">
            <Input label="Name" value={name} onChange={(event) => setName(event.target.value)} error={fields.name} hint="Like Computer Science" minLength={2} maxLength={100} required autoFocus={!department} />
            <Input label="Code" value={code} onChange={(event) => setCode(event.target.value)} error={fields.code} hint="Short and unique, like CS" minLength={2} maxLength={20} required />
            <Select
              label="Head of department"
              value={headId}
              onChange={(event) => setHeadId(event.target.value)}
              error={fields.headId}
              hint={!teachers.length && !head ? headWords.nobody : head && headId !== head.id ? headWords.replaces(head.name) : undefined}
            >
              <option value="">Nobody for now</option>
              {head && options([head])}
              {here.length && others.length ? (
                <>
                  <optgroup label="Teach here">{options(here)}</optgroup>
                  <optgroup label="Other teachers">{options(others)}</optgroup>
                </>
              ) : (
                options(teachers)
              )}
            </Select>
            <p className="text-sm text-text-2">{headWords.does}</p>
            {message && !Object.keys(fields).length && <Notice>{message}</Notice>}
          </div>
        </DialogBody>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy} disabled={Boolean(same)}>
            {department ? "Save" : "Add department"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

/** Who runs which department. Each one opens down to its subjects. */
export const AdminDepartments = () => {
  const toast = useToast();
  const [editing, setEditing] = useState<AdminDepartment | "new" | null>(null);
  const [removing, setRemoving] = useState<AdminDepartment | null>(null);
  const query = useQuery({ queryKey: ["admin", "departments"], queryFn: () => api<{ data: Data }>("/admin/departments").then(({ data }) => data) });
  if (query.isPending) return <Loading rows={8} />;
  if (query.error) return <Failed error={query.error} retry={query.refetch} />;
  const { departments, teachers } = query.data;

  return (
    <>
      <PageHeader title="Departments" note="Add each one and choose a teacher as its head. Open one to see its courses, people and results">
        {departments.length > 0 && <Button onClick={() => setEditing("new")}>Add department</Button>}
      </PageHeader>
      <Card className="overflow-hidden p-0!">
        {departments.length === 0 ? (
          <Empty drawing="school" title="No departments yet" action={<Button onClick={() => setEditing("new")}>Add department</Button>}>
            Add the first one, and choose a teacher as its head. They set up the courses, semesters and subjects.
          </Empty>
        ) : (
          <ul>
            {departments.map((department) => {
              const { id, name, code, head, totals, createdAt } = department;
              const empty = Object.values(totals).every((count) => count === 0);
              return (
                <li key={id} className="grid items-center gap-x-6 gap-y-3 border-b border-rule px-5.5 py-4 last:border-0 max-sm:px-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_224px]">
                  <span className="min-w-0">
                    <Link to={`/admin/departments/${id}`} className="block truncate rounded font-medium underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-muted">
                      {name}
                    </Link>
                    <span className="block text-[13px] leading-5 text-muted">
                      {code}, since {day(createdAt)}
                    </span>
                    <span className="tnum block text-[13px] leading-5 text-text-2">
                      {plural(totals.students, "student")}, {plural(totals.teachers, "teacher")}, {plural(totals.subjects, "subject")}
                    </span>
                  </span>
                  <span className="min-w-0">
                    {head ? (
                      <PersonLine person={{ ...head, from: "users" }} size={36}>
                        <span className="block truncate">{head.name}</span>
                        <span className={`block truncate text-[13px] leading-5 ${head.suspendedAt ? "text-danger-text" : "text-muted"}`}>{head.suspendedAt ? "Suspended" : head.email}</span>
                      </PersonLine>
                    ) : (
                      <StatusDot tone="amber">Needs a head</StatusDot>
                    )}
                  </span>
                  <span className="flex justify-end gap-2 max-lg:flex-row-reverse">
                    {empty && (
                      <Button variant="quiet" onClick={() => setRemoving(department)}>
                        Delete
                      </Button>
                    )}
                    <Button variant={head ? "secondary" : "primary"} aria-label={head ? `Change ${name}` : `Choose the head of ${name}`} onClick={() => setEditing(department)}>
                      {head ? "Change" : "Choose a head"}
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Presence>{editing && <DepartmentDialog department={editing === "new" ? null : editing} teachers={teachers} onClose={() => setEditing(null)} />}</Presence>
      <Presence>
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
      </Presence>
    </>
  );
};

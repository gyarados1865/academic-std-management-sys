import { useQuery } from "@tanstack/react-query";
import { Building2, Hourglass } from "lucide-react";

import { ago } from "@shared/format";
import { requestPlace } from "@shared/student";
import type { Id, OpenDepartment, OwnRequest, TeacherHome } from "@shared/types";
import { api, queryClient } from "../lib/api";
import { useSubmit } from "../lib/hooks";
import { CardHead } from "./board";
import { Button, Card, Empty, Failed, Loading, Notice, StatusDot, useToast } from "./ui";

/** A request that nobody has answered yet, and the way to take it back. Used in both portals. */
export const WaitingRequest = ({ request, path }: { request: OwnRequest; path: "/student/request" | "/teacher/request" }) => {
  const toast = useToast();
  const { submit, busy, message } = useSubmit(async () => {
    await api(path, { method: "DELETE" });
    await queryClient.invalidateQueries();
    toast("Request withdrawn");
  });
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="tile tile-peach grid size-12 shrink-0 place-items-center rounded-2xl">
          <Hourglass size={20} strokeWidth={1.6} aria-hidden />
        </span>
        <span className="min-w-0 flex-1 basis-52">
          <span className="block font-medium">{requestPlace(request)}</span>
          <span className="block text-sm text-text-2">
            Waiting for the head of {request.department.name}, sent {ago(request.createdAt)}
          </span>
        </span>
        <Button variant="secondary" busy={busy} onClick={() => submit()}>
          Withdraw
        </Button>
      </div>
      {message && (
        <div className="mt-4">
          <Notice>{message}</Notice>
        </div>
      )}
    </Card>
  );
};

const DepartmentRow = ({ row, declined }: { row: OpenDepartment; declined: boolean }) => {
  const toast = useToast();
  const { submit, busy, message } = useSubmit(async (departmentId: Id) => {
    await api("/teacher/request", { method: "POST", body: { departmentId } });
    await queryClient.invalidateQueries({ queryKey: ["teacher-home"] });
    toast("Request sent", { saved: true });
  });
  return (
    <li className="border-b border-rule py-3.5 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised">
          <Building2 size={18} strokeWidth={1.6} aria-hidden />
        </span>
        <span className="min-w-0 flex-1 basis-52">
          <span className="block font-medium">{row.name}</span>
          <span className="block text-[13px] leading-5 text-muted">
            {row.code}, headed by {row.head}
          </span>
          {row.description && <span className="mt-0.5 line-clamp-2 block text-sm text-text-2">{row.description}</span>}
        </span>
        {declined ? (
          <StatusDot tone="red">Declined</StatusDot>
        ) : (
          <Button variant="secondary" busy={busy} onClick={() => submit(row.id)}>
            Ask to join
          </Button>
        )}
      </div>
      {message && (
        <div className="mt-3">
          <Notice>{message}</Notice>
        </div>
      )}
    </li>
  );
};

/** Every department with a head, for a teacher to ask for a place in. */
export const JoinDepartment = ({ home: { records, request } }: { home: TeacherHome }) => {
  const query = useQuery({ queryKey: ["departments"], queryFn: () => api<{ data: OpenDepartment[] }>("/teacher/departments").then(({ data }) => data) });
  // One request at a time, so there is nothing to choose from until it is answered.
  if (request?.status === "PENDING") return <WaitingRequest request={request} path="/teacher/request" />;

  const joined = new Set(records.map(({ department }) => department.id));
  const others = query.data?.filter(({ id }) => !joined.has(id)) ?? [];
  return (
    <Card>
      <CardHead title={records.length ? "Other departments" : "Departments"} note="The head decides, and then gives you your subjects" />
      {query.isPending ? (
        <Loading rows={3} />
      ) : query.error ? (
        <Failed error={query.error} retry={query.refetch} />
      ) : others.length ? (
        <ul>
          {others.map((row) => (
            <DepartmentRow key={row.id} row={row} declined={request?.status === "DECLINED" && request.department.id === row.id} />
          ))}
        </ul>
      ) : (
        <Empty drawing="school" title={records.length ? "No other department" : "No department yet"}>
          {records.length ? "You're already in every department there is." : "Departments appear here once their heads have set them up."}
        </Empty>
      )}
    </Card>
  );
};

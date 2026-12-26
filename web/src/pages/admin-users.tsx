import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { activityLabel, ago, day, number } from "@shared/format";
import type { AdminUser } from "@shared/types";
import { PersonLine } from "../components/avatar";
import { Presence } from "../components/motion";
import { type Column, DataTable, Pages, SearchBox } from "../components/table";
import { Button, Card, Confirm, Dialog, DialogActions, DialogBody, Empty, Failed, Loading, Notice, PageHeader, Select, StatusDot, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useList, useSubmit, useUrlState, useUser } from "../lib/hooks";
import { NotFound } from "./problem";

const statusOf = ({ suspendedAt, emailVerified }: AdminUser) =>
  suspendedAt ? <StatusDot tone="red">Suspended</StatusDot> : emailVerified ? <StatusDot tone="green">Active</StatusDot> : <StatusDot tone="amber">Not confirmed</StatusDot>;

const refresh = () => queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === "admin" || queryKey[1] === "admin/users" });

const UserDialog = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const me = useUser();
  const toast = useToast();
  const [asking, setAsking] = useState<"suspend" | "delete" | "admin" | null>(null);
  const query = useQuery({ queryKey: ["admin", "user", id], queryFn: () => api<{ data: AdminUser }>(`/admin/users/${id}`).then(({ data }) => data) });
  const path = `/admin/users/${id}`;

  const change = async (body: object, message: string) => {
    await api(path, { method: "PATCH", body });
    await refresh();
    toast(message);
  };
  const { submit, busy, message } = useSubmit((action: () => Promise<unknown>) => action());

  const user = query.data;
  if (user && asking === "suspend")
    return (
      <Confirm
        title={`Suspend ${user.name}?`}
        action="Suspend account"
        body="They'll be signed out everywhere and can't sign in again until you restore the account. Their records are kept."
        onClose={() => setAsking(null)}
        onConfirm={() => change({ suspended: true }, "Account suspended")}
      />
    );
  if (user && asking === "admin")
    return (
      <Confirm
        title={`Make ${user.name} an admin?`}
        action="Make admin"
        body="Admins can suspend, restore and delete accounts, and see the activity overview. They can't open anyone's records."
        onClose={() => setAsking(null)}
        onConfirm={() => change({ role: "admin" }, `${user.name} is now an admin`)}
      />
    );
  if (user && asking === "delete")
    return (
      <Confirm
        title={`Delete ${user.name}'s account?`}
        action="Delete account"
        body={`The account and its ${number(Object.values(user.records).reduce((sum, count) => sum + count, 0))} records will be deleted for good. If you only want to stop them signing in, suspend the account instead.`}
        onClose={() => setAsking(null)}
        onConfirm={async () => {
          await api(path, { method: "DELETE" });
          onClose();
          await refresh();
          toast("Account deleted");
        }}
      />
    );

  return (
    <Dialog wide title={user?.name ?? "Account"} note={user?.email} onClose={onClose}>
      <DialogBody>
        {query.isPending ? (
          <Loading rows={5} />
        ) : query.error ? (
          <Failed error={query.error} retry={query.refetch} />
        ) : (
          user && (
            <>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
                {[
                  ["Status", statusOf(user)],
                  ["Role", user.role === "admin" ? "Admin" : "User"],
                  ["Joined", day(user.createdAt)],
                  ["Last seen", user.lastSeenAt ? ago(user.lastSeenAt) : "Signed out"],
                  ["Students", number(user.records.students)],
                  ["Subjects", number(user.records.subjects)],
                  ["Attendance marks", number(user.records.attendances)],
                  ["Results", number(user.records.results)],
                ].map(([label, value], index) => (
                  <div key={index}>
                    <dt className="text-[13px] text-muted">{label}</dt>
                    <dd className="tnum">{value}</dd>
                  </div>
                ))}
              </dl>
              <h3 className="mt-6 mb-1 font-medium">Recent activity</h3>
              {user.activities?.length ? (
                <ul>
                  {user.activities.map((event) => (
                    <li key={event.id} className="flex gap-4 border-b border-line py-2 text-sm last:border-0">
                      <span className="mr-auto">{activityLabel(event)}</span>
                      <span className="whitespace-nowrap text-muted">{ago(event.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Nothing yet</p>
              )}
              {message && (
                <div className="mt-4">
                  <Notice>{message}</Notice>
                </div>
              )}
            </>
          )
        )}
      </DialogBody>
      {user && user.id !== me.id && (
        <DialogActions>
          <div className="flex w-full flex-wrap gap-2">
            <Button variant="danger" className="mr-auto" onClick={() => setAsking("delete")}>
              Delete
            </Button>
            {user.lastSeenAt && (
              <Button
                variant="secondary"
                busy={busy}
                onClick={() =>
                  submit(async () => {
                    await api(`${path}/sign-out`, { method: "POST" });
                    await refresh();
                    toast("Signed out everywhere");
                  })
                }
              >
                Sign out
              </Button>
            )}
            {user.role === "admin" ? (
              <Button variant="secondary" busy={busy} onClick={() => submit(() => change({ role: "user" }, `${user.name} is no longer an admin`))}>
                Remove admin
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setAsking("admin")}>
                Make admin
              </Button>
            )}
            {user.suspendedAt ? (
              <Button busy={busy} onClick={() => submit(() => change({ suspended: false }, "Account restored"))}>
                Restore
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setAsking("suspend")}>
                Suspend
              </Button>
            )}
          </div>
        </DialogActions>
      )}
    </Dialog>
  );
};

export const AdminUsers = () => {
  const me = useUser();
  return me.role === "admin" ? <UserList /> : <NotFound />;
};

const UserList = () => {
  const me = useUser();
  const url = useUrlState();
  const [open, setOpen] = useState<string | null>(null);
  const sort = url.get("sort") || "createdAt";
  const order = url.get("order") || "desc";
  const list = useList<AdminUser>("admin/users", {
    page: url.get("page") || 1,
    limit: 20,
    search: url.get("search"),
    role: url.get("role"),
    status: url.get("status"),
    sortBy: sort,
    sortOrder: order,
  });

  const columns: Column<AdminUser>[] = [
    {
      label: "Name",
      sort: "name",
      render: ({ id, name, email }) => (
        <button type="button" onClick={() => setOpen(id)} className="block w-full rounded text-left">
          <PersonLine person={{ id, name }} size={36}>
            <span className="block underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-muted">
              {name}
              {id === me.id && <span className="text-muted"> (you)</span>}
            </span>
            <span className="block text-[13px] leading-5 break-all text-muted">{email}</span>
          </PersonLine>
        </button>
      ),
    },
    { label: "Status", render: statusOf },
    { label: "Role", wide: true, render: ({ role }) => (role === "admin" ? "Admin" : "User") },
    { label: "Students", numeric: true, wide: true, render: ({ records }) => number(records.students) },
    { label: "Last seen", wide: true, render: ({ lastSeenAt }) => (lastSeenAt ? ago(lastSeenAt) : "Signed out") },
    { label: "Joined", sort: "createdAt", wide: true, render: ({ createdAt }) => day(createdAt) },
  ];

  return (
    <>
      <PageHeader title="Users" note="Accounts and totals. What's inside a workspace stays private to its owner." />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox url={url} placeholder="Name or email" />
        <div className="min-w-0 flex-1 basis-36 sm:max-w-52">
          <Select hideLabel label="Role" value={url.get("role")} onChange={(event) => url.set({ role: event.target.value })}>
            <option value="">Role: all</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </Select>
        </div>
        <div className="min-w-0 flex-1 basis-36 sm:max-w-52">
          <Select hideLabel label="Status" value={url.get("status")} onChange={(event) => url.set({ status: event.target.value })}>
            <option value="">Status: all</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="unconfirmed">Not confirmed</option>
          </Select>
        </div>
      </div>
      <Card className="overflow-hidden p-0!">
        {list.isPending ? (
          <div className="px-5">
            <Loading rows={8} />
          </div>
        ) : list.error && !list.data ? (
          <Failed error={list.error} retry={list.refetch} />
        ) : list.data!.data.length === 0 ? (
          <Empty drawing="search" title="No accounts match">
            Try a different search or fewer filters.
          </Empty>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={list.data!.data}
              url={url}
              sort={sort}
              order={order}
              stale={list.isPlaceholderData}
              actions={({ id, name }) => (
                <Button variant="quiet" aria-label={`Manage ${name}`} onClick={() => setOpen(id)} className="max-md:hidden">
                  Manage
                </Button>
              )}
            />
            <Pages pagination={list.data!.pagination} url={url} />
          </>
        )}
      </Card>
      <Presence>{open && <UserDialog id={open} onClose={() => setOpen(null)} />}</Presence>
    </>
  );
};

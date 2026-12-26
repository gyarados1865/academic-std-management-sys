import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { activityLabel, ago, day, number } from "@shared/format";
import { PORTALS, accountStatus, accountStatusLabel, portals } from "@shared/portals";
import type { AdminUser, Portal } from "@shared/types";
import { AccountStatus, ApprovalButtons, DisapproveDialog, refreshAccounts } from "../components/approval";
import { PersonLine } from "../components/avatar";
import { Presence } from "../components/motion";
import { type Column, DataTable, Pages, SearchBox } from "../components/table";
import { Button, Card, Confirm, Dialog, DialogActions, DialogBody, Empty, Failed, Loading, Notice, PageHeader, Select, useToast } from "../components/ui";
import { api } from "../lib/api";
import { useList, useSubmit, useUrlState, useUser } from "../lib/hooks";

const statuses = Object.entries(accountStatusLabel);

const UserDialog = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const me = useUser();
  const toast = useToast();
  const [asking, setAsking] = useState<"suspend" | "disapprove" | "delete" | "admin" | null>(null);
  const query = useQuery({ queryKey: ["admin", "user", id], queryFn: () => api<{ data: AdminUser }>(`/admin/users/${id}`).then(({ data }) => data) });
  const path = `/admin/users/${id}`;

  const change = async (body: object, message: string) => {
    await api(path, { method: "PATCH", body });
    await refreshAccounts();
    toast(message);
  };
  const { submit, busy, message } = useSubmit((action: () => Promise<unknown>) => action());

  const user = query.data;
  if (user && asking === "disapprove") return <DisapproveDialog user={user} onClose={() => setAsking(null)} />;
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
        body={`Admins approve, suspend and delete accounts, and see the activity overview. They can't open anyone's records.${user.role === "teacher" ? " Their own workspace is kept, but stays closed while they are an admin." : ""}`}
        onClose={() => setAsking(null)}
        onConfirm={() => change({ role: "admin" }, `${user.name} is now an admin`)}
      />
    );
  if (user && asking === "delete")
    return (
      <Confirm
        title={`Delete ${user.name}'s account?`}
        action="Delete account"
        body={
          user.role === "student"
            ? "The account and its class requests will be deleted for good. The attendance and marks their teachers keep stay with the teachers. If you only want to stop them signing in, suspend the account instead."
            : `The account and its ${number(Object.values(user.records).reduce((sum, count) => sum + count, 0))} records will be deleted for good. If you only want to stop them signing in, suspend the account instead.`
        }
        onClose={() => setAsking(null)}
        onConfirm={async () => {
          await api(path, { method: "DELETE" });
          onClose();
          await refreshAccounts();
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
                  ["Status", <AccountStatus user={user} />],
                  ["Portal", portals[user.role].label],
                  ["Joined", day(user.createdAt)],
                  ["Last seen", user.lastSeenAt ? ago(user.lastSeenAt) : "Signed out"],
                  ...(user.role === "student"
                    ? []
                    : [
                        ["Students", number(user.records.students)],
                        ["Subjects", number(user.records.subjects)],
                        ["Attendance marks", number(user.records.attendances)],
                        ["Results", number(user.records.results)],
                      ]),
                ].map(([label, value], index) => (
                  <div key={index}>
                    <dt className="text-[13px] text-muted">{label}</dt>
                    <dd className="tnum">{value}</dd>
                  </div>
                ))}
              </dl>
              {user.id !== me.id && (
                <div className="mt-6 max-w-60">
                  <Select
                    label="Change portal"
                    value={user.role}
                    disabled={busy}
                    onChange={({ target }) => {
                      const role = target.value as Portal;
                      if (role === "admin") return setAsking("admin");
                      void submit(() => change({ role }, `${user.name} now uses the ${role} portal`));
                    }}
                  >
                    {PORTALS.map((portal) => (
                      <option key={portal} value={portal}>
                        {portals[portal].label}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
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
                    await refreshAccounts();
                    toast("Signed out everywhere");
                  })
                }
              >
                Sign out
              </Button>
            )}
            {user.suspendedAt ? (
              <Button variant="secondary" busy={busy} onClick={() => submit(() => change({ suspended: false }, "Account restored"))}>
                Restore
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setAsking("suspend")}>
                Suspend
              </Button>
            )}
            {user.approval !== "DISAPPROVED" && (
              <Button variant="secondary" onClick={() => setAsking("disapprove")}>
                Disapprove
              </Button>
            )}
            {user.approval !== "APPROVED" && (
              <Button busy={busy} onClick={() => submit(() => change({ approval: "APPROVED" }, `${user.name} is approved`))}>
                Approve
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
      render: (user) => (
        <>
          <button type="button" onClick={() => setOpen(user.id)} className="block w-full rounded text-left">
            <PersonLine person={{ id: user.id, name: user.name }} size={36}>
              <span className="block underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-muted">
                {user.name}
                {user.id === me.id && <span className="text-muted"> (you)</span>}
              </span>
              <span className="block text-[13px] leading-5 wrap-anywhere text-muted">{user.email}</span>
              <span className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px] leading-5 md:hidden">
                <AccountStatus user={user} />
                <span className="text-text-2">{portals[user.role].label}</span>
              </span>
            </PersonLine>
          </button>
          {accountStatus(user) === "waiting" && (
            <span className="mt-3 mb-1 block md:hidden">
              <ApprovalButtons user={user} />
            </span>
          )}
        </>
      ),
    },
    { label: "Status", wide: true, render: (user) => <AccountStatus user={user} /> },
    { label: "Portal", wide: true, render: ({ role }) => portals[role].label },
    { label: "Last seen", wide: "xl", render: ({ lastSeenAt }) => (lastSeenAt ? ago(lastSeenAt) : "Signed out") },
    { label: "Joined", sort: "createdAt", wide: true, render: ({ createdAt }) => day(createdAt) },
  ];

  return (
    <>
      <PageHeader title="Users" note="Approve, suspend or delete accounts. What's inside a workspace stays private to its owner." />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox url={url} placeholder="Name or email" />
        <div className="min-w-0 flex-1 basis-36 sm:max-w-52">
          <Select hideLabel label="Portal" value={url.get("role")} onChange={(event) => url.set({ role: event.target.value })}>
            <option value="">Portal: all</option>
            {PORTALS.map((portal) => (
              <option key={portal} value={portal}>
                {portals[portal].label}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-w-0 flex-1 basis-36 sm:max-w-52">
          <Select hideLabel label="Status" value={url.get("status")} onChange={(event) => url.set({ status: event.target.value })}>
            <option value="">Status: all</option>
            {statuses.map(([status, label]) => (
              <option key={status} value={status}>
                {label}
              </option>
            ))}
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
          url.get("status") === "waiting" && !url.get("search") && !url.get("role") ? (
            <Empty drawing="graduate" title="Nobody is waiting">
              New students and teachers appear here once they have confirmed their email address.
            </Empty>
          ) : (
            <Empty drawing="search" title="No accounts match">
              Try a different search or fewer filters.
            </Empty>
          )
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={list.data!.data}
              url={url}
              sort={sort}
              order={order}
              stale={list.isPlaceholderData}
              actions={(user) => (
                <span className="flex justify-end gap-2 max-md:hidden">
                  {accountStatus(user) === "waiting" && <ApprovalButtons user={user} />}
                  <Button variant="quiet" aria-label={`Manage ${user.name}`} onClick={() => setOpen(user.id)}>
                    Manage
                  </Button>
                </span>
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

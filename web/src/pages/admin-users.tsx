import { useQuery } from "@tanstack/react-query";
import { Building2, UserPlus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { activityLabel, ago, day, plural } from "@shared/format";
import { headWords } from "@shared/heads";
import { PORTALS, accountKind, accountStatus, accountStatusLabel, isPortal, portalName, portals } from "@shared/portals";
import type { AdminDepartments, AdminUser, AdminUserDetail, Portal } from "@shared/types";
import { AccountStatus, ApprovalButtons, DisapproveDialog, refreshAccounts } from "../components/approval";
import { Avatar, PersonLine } from "../components/avatar";
import { Line } from "../components/board";
import { Presence } from "../components/motion";
import { form } from "../components/section";
import { type Column, DataTable, Pages, SearchBox } from "../components/table";
import { Button, Card, Confirm, Dialog, DialogActions, DialogBody, Empty, Failed, Loading, Notice, PageHeader, Select, buttonClass, useToast } from "../components/ui";
import { api } from "../lib/api";
import { useList, useSubmit, useUrlState, useUser } from "../lib/hooks";

const statuses = Object.entries(accountStatusLabel);

/** Upgrades a teacher, by giving them a department. */
const HeadDialog = ({ user, onClose }: { user: AdminUser; onClose: () => void }) => {
  const toast = useToast();
  const [chosen, setChosen] = useState("");
  const query = useQuery({ queryKey: ["admin", "departments"], queryFn: () => api<{ data: AdminDepartments }>("/admin/departments").then(({ data }) => data) });
  const departments = query.data?.departments ?? [];
  // One without a head comes first, since that is usually why someone is here.
  const department = departments.find(({ id }) => id === chosen) ?? departments.find(({ head }) => !head) ?? departments[0];
  const { submit, busy, message } = useSubmit(async () => {
    await api(`/admin/departments/${department!.id}`, { method: "PATCH", body: { headId: user.id } });
    await refreshAccounts();
    toast(`${user.name} now runs ${department!.name}`, { saved: true });
    onClose();
  });
  return (
    <Dialog title={`Make ${user.name} an HOD`} onClose={onClose}>
      <form {...form(submit)} className="contents">
        <DialogBody>
          {query.isPending ? (
            <Loading rows={3} />
          ) : query.error ? (
            <Failed error={query.error} retry={query.refetch} />
          ) : (
            <div className="space-y-5">
              <p className="text-text-2">{headWords.does}</p>
              {department ? (
                <Select label="Department" value={department.id} onChange={(event) => setChosen(event.target.value)} hint={department.head ? headWords.replaces(department.head.name) : undefined}>
                  {departments.map(({ id, name, head }) => (
                    <option key={id} value={id}>
                      {name}, {head ? `run by ${head.name}` : "needs a head"}
                    </option>
                  ))}
                </Select>
              ) : (
                <p>There is no department yet. Add one first, and choose its head there.</p>
              )}
              {message && <Notice>{message}</Notice>}
            </div>
          )}
        </DialogBody>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {query.data && !department ? (
            <Link to="/admin/departments" className={buttonClass()}>
              Go to departments
            </Link>
          ) : (
            <Button type="submit" busy={busy} disabled={!department}>
              Make HOD
            </Button>
          )}
        </DialogActions>
      </form>
    </Dialog>
  );
};

/** Where someone studies or teaches, each with a way to the whole record. */
const Places = ({ user: { role, students, teachers, department, request } }: { user: AdminUserDetail }) => {
  if (role === "admin") return null;
  const nothing = !students.length && !teachers.length && !department && !request;
  return (
    <>
      <h3 className="mt-6 mb-1 font-medium">{role === "student" ? "Studies" : "Works"}</h3>
      {nothing && <p className="text-sm text-muted">No department keeps records about them yet</p>}
      <ul>
        {department && <Line to={`/admin/departments/${department.id}`} icon={Building2} title={department.name} note="Head of department" />}
        {students.map(({ id, name, photoId, registrationNumber, semester, department: { name: place }, _count }) => (
          <Line
            key={id}
            to={`/students/${id}`}
            lead={<Avatar person={{ id, name, photoId }} size={42} />}
            title={semester ? `${semester.course.name}, ${semester.name}` : "No semester yet"}
            note={`${place}, ${registrationNumber}`}
            valueNote={plural(_count.enrollments, "subject")}
          />
        ))}
        {teachers.map(({ id, name, photoId, employeeId, designation, department: { name: place }, subjects }) => (
          <Line
            key={id}
            to={`/teachers/${id}`}
            lead={<Avatar person={{ id, name, photoId, from: "teachers" }} size={42} />}
            title={subjects.length ? subjects.map((subject) => subject.name).join(", ") : "No subjects yet"}
            note={`${designation ?? "Teacher"}, ${place}, ${employeeId}`}
            valueNote={plural(subjects.length, "subject")}
          />
        ))}
        {request && (
          <Line
            icon={UserPlus}
            title={request.semester ? `Asked for ${request.semester.course.name}, ${request.semester.name}` : `Asked to join ${request.department.name}`}
            note={`${request.department.name}, ${ago(request.createdAt)}`}
            valueNote={request.status === "PENDING" ? "Waiting" : "Declined"}
          />
        )}
      </ul>
    </>
  );
};

const UserDialog = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const me = useUser();
  const toast = useToast();
  const [asking, setAsking] = useState<"suspend" | "disapprove" | "delete" | Portal | null>(null);
  const query = useQuery({ queryKey: ["admin", "user", id], queryFn: () => api<{ data: AdminUserDetail }>(`/admin/users/${id}`).then(({ data }) => data) });
  const path = `/admin/users/${id}`;

  const change = async (body: object, message: string) => {
    await api(path, { method: "PATCH", body });
    await refreshAccounts();
    toast(message);
  };
  const { submit, busy, message } = useSubmit((action: () => Promise<unknown>) => action());

  const user = query.data;
  // A teacher becomes a head by being given a department.
  const promotable = user?.role === "teacher" && accountStatus(user) === "active";
  if (user && asking === "hod") return <HeadDialog user={user} onClose={() => setAsking(null)} />;
  if (user && asking === "disapprove") return <DisapproveDialog user={user} onClose={() => setAsking(null)} />;
  if (user && asking === "suspend")
    return (
      <Confirm
        title={`Suspend ${user.name}?`}
        action="Suspend account"
        body={`They'll be signed out everywhere and can't sign in again until you restore the account. ${user.department ? `${user.department.name} stays theirs, but takes no requests in the meantime.` : "Their records are kept."}`}
        onClose={() => setAsking(null)}
        onConfirm={() => change({ suspended: true }, "Account suspended")}
      />
    );
  if (user && isPortal(asking))
    return (
      <Confirm
        title={`Make ${user.name} ${accountKind[asking]}?`}
        action={`Make ${portalName[asking]}`}
        body={[
          asking === "admin" && "Admins approve, suspend and delete accounts, add departments and choose who runs them. They can open every record of every department, but not change it.",
          user.department && `${user.department.name} will need a new head.`,
        ]
          .filter(Boolean)
          .join(" ")}
        onClose={() => setAsking(null)}
        onConfirm={() => change({ role: asking }, `${user.name} is now ${accountKind[asking]}`)}
      />
    );
  if (user && asking === "delete")
    return (
      <Confirm
        title={`Delete ${user.name}'s account?`}
        action="Delete account"
        body={
          `The account will be deleted for good. ${user.department ? `${user.department.name} stays with all its records, and needs a new head.` : "Whatever a department keeps about them stays there."} If you only want to stop them signing in, suspend the account instead.`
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
                      if (role === user.role) return;
                      if (role === "admin" || role === "hod" || user.department) return setAsking(role);
                      void submit(() => change({ role }, `${user.name} now uses the ${portalName[role]} portal`));
                    }}
                  >
                    {PORTALS.filter((portal) => portal !== "hod" || promotable || user.role === "hod").map((portal) => (
                      <option key={portal} value={portal}>
                        {portals[portal].label}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <Places user={user} />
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
            {promotable && <Button onClick={() => setAsking("hod")}>Make HOD</Button>}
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
  // In the address, so other pages can lead to someone, and coming back from their record opens them again.
  const open = url.get("user");
  const setOpen = (id: string | null) => url.set({ user: id ?? undefined, page: url.get("page") || undefined });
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
            <PersonLine person={{ ...user, from: "users" }} size={36}>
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
      <PageHeader title="Users" note="Approve, suspend or delete accounts. Open someone to see where they study or teach" />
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
              New accounts appear here once they have confirmed their email address.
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

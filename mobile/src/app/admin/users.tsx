import { activityLabel, ago, day, number, plural } from "@shared/format";
import { headWords } from "@shared/heads";
import { PORTALS, accountKind, accountStatus, accountStatusLabel, isPortal, portalName, portals } from "@shared/portals";
import type { AdminDepartments, AdminUser, AdminUserDetail, Portal } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import Building2 from "lucide-react-native/icons/building-2";
import UserPlus from "lucide-react-native/icons/user-plus";
import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, View } from "react-native";

import { AccountStatus, ApprovalButtons, Disapprove, refreshAccounts } from "@/components/approval";
import { useOpen } from "@/components/about";
import { Avatar } from "@/components/avatar";
import { Line } from "@/components/board";
import { Filter, SearchBox, Select } from "@/components/fields";
import { Confirm, Sheet } from "@/components/sheet";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Empty, Facts, Failed, Loading, Notice, Row, Slab } from "@/components/ui";
import { api } from "@/lib/api";
import { useDebounced, useList, useSubmit, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

/** Upgrades a teacher, by giving them a department. */
const HeadSheet = ({ user, onClose, onLeave }: { user: AdminUser; onClose: () => void; onLeave: () => void }) => {
  const toast = useToast();
  const router = useRouter();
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
  const none = Boolean(query.data) && !department;
  return (
    <Sheet
      title={`Make ${user.name} an HOD`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            Cancel
          </Button>
          <Button
            busy={busy}
            disabled={!department && !none}
            onPress={() => {
              if (!none) return void submit();
              onLeave();
              router.navigate("/admin/departments");
            }}
          >
            {none ? "Go to departments" : "Make HOD"}
          </Button>
        </>
      }
    >
      {query.error ? (
        <Failed error={query.error} retry={query.refetch} />
      ) : !query.data ? (
        <Loading rows={3} />
      ) : (
        <>
          <Text tone="text2">{headWords.does}</Text>
          {department ? (
            <Select
              label="Department"
              value={department.id}
              choices={departments.map(({ id, name, head }) => [id, `${name}, ${head ? `run by ${head.name}` : "needs a head"}`])}
              onChange={setChosen}
              hint={department.head ? headWords.replaces(department.head.name) : undefined}
            />
          ) : (
            <Text>There is no department yet. Add one first, and choose its head there.</Text>
          )}
          {message ? <Notice>{message}</Notice> : null}
        </>
      )}
    </Sheet>
  );
};

/** Where someone studies or teaches, each with a way to the whole record. */
const Places = ({ user: { role, students, teachers, department, request }, onLeave }: { user: AdminUserDetail; onLeave: () => void }) => {
  const open = useOpen();
  if (role === "admin") return null;
  const to = (page: string) => () => {
    onLeave();
    open(page)?.();
  };
  return (
    <View>
      <Text medium accessibilityRole="header" style={{ marginBottom: 4 }}>
        {role === "student" ? "Studies" : "Works"}
      </Text>
      {!students.length && !teachers.length && !department && !request && (
        <Text size="sm" tone="muted">
          No department keeps records about them yet
        </Text>
      )}
      {department && <Line onPress={to(`/admin/departments/${department.id}`)} icon={Building2} title={department.name} note="Head of department" />}
      {students.map(({ id, name, photoId, registrationNumber, semester, department: { name: place }, _count }) => (
        <Line
          key={id}
          onPress={to(`/students/${id}`)}
          lead={<Avatar person={{ id, name, photoId }} size={42} />}
          title={semester ? `${semester.course.code}, ${semester.name}` : "No semester yet"}
          note={`${place}, ${registrationNumber}`}
          valueNote={plural(_count.enrollments, "subject")}
        />
      ))}
      {teachers.map(({ id, name, photoId, employeeId, department: { name: place }, subjects }) => (
        <Line
          key={id}
          onPress={to(`/teachers/${id}`)}
          lead={<Avatar person={{ id, name, photoId, from: "teachers" }} size={42} />}
          title={subjects.length ? subjects.map((subject) => subject.name).join(", ") : "No subjects yet"}
          note={`${place}, ${employeeId}`}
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
    </View>
  );
};

const UserSheet = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const me = useUser();
  const colors = useColors();
  const toast = useToast();
  const [asking, setAsking] = useState<"suspend" | "disapprove" | "delete" | Portal | null>(null);
  const query = useQuery({ queryKey: ["admin", "user", id], queryFn: () => api<{ data: AdminUserDetail }>(`/admin/users/${id}`).then(({ data }) => data) });
  const path = `/admin/users/${id}`;
  const { submit, busy, message } = useSubmit((action: () => Promise<unknown>) => action());

  const change = async (body: object, done: string) => {
    await api(path, { method: "PATCH", body });
    await refreshAccounts();
    toast(done);
  };

  const user = query.data;
  const cancel = () => setAsking(null);
  // A teacher becomes a head by being given a department.
  const promotable = user?.role === "teacher" && accountStatus(user) === "active";
  if (user && asking === "hod") return <HeadSheet user={user} onClose={cancel} onLeave={onClose} />;
  if (user && asking === "disapprove") return <Disapprove user={user} onClose={cancel} />;
  if (user && asking === "suspend")
    return (
      <Confirm
        title={`Suspend ${user.name}?`}
        action="Suspend account"
        body={`They'll be signed out everywhere and can't sign in again until you restore the account. ${user.department ? `${user.department.name} stays theirs, but takes no requests in the meantime.` : "Their records are kept."}`}
        onClose={cancel}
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
        onClose={cancel}
        onConfirm={() => change({ role: asking }, `${user.name} is now ${accountKind[asking]}`)}
      />
    );
  if (user && asking === "delete")
    return (
      <Confirm
        title={`Delete ${user.name}'s account?`}
        action="Delete account"
        body={`The account will be deleted for good. ${user.department ? `${user.department.name} stays with all its records, and needs a new head.` : "Whatever a department keeps about them stays there."} If you only want to stop them signing in, suspend the account instead.`}
        onClose={cancel}
        onConfirm={async () => {
          await api(path, { method: "DELETE" });
          onClose();
          await refreshAccounts();
          toast("Account deleted");
        }}
      />
    );

  return (
    <Sheet
      title={user?.name ?? "Account"}
      note={user?.email}
      onClose={onClose}
      footer={
        user && user.id !== me.id ? (
          <>
            <Button small variant="danger" style={{ marginRight: "auto" }} onPress={() => setAsking("delete")}>
              Delete
            </Button>
            {user.lastSeenAt && (
              <Button
                small
                variant="secondary"
                busy={busy}
                onPress={() =>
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
              <Button small variant="secondary" busy={busy} onPress={() => submit(() => change({ suspended: false }, "Account restored"))}>
                Restore
              </Button>
            ) : (
              <Button small variant="secondary" onPress={() => setAsking("suspend")}>
                Suspend
              </Button>
            )}
            {user.approval !== "DISAPPROVED" && (
              <Button small variant="secondary" onPress={() => setAsking("disapprove")}>
                Disapprove
              </Button>
            )}
            {promotable && (
              <Button small onPress={() => setAsking("hod")}>
                Make HOD
              </Button>
            )}
            {user.approval !== "APPROVED" && (
              <Button small busy={busy} onPress={() => submit(() => change({ approval: "APPROVED" }, `${user.name} is approved`))}>
                Approve
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {query.error ? (
        <Failed error={query.error} retry={query.refetch} />
      ) : !user ? (
        <Loading rows={5} />
      ) : (
        <>
          {message ? <Notice>{message}</Notice> : null}
          <Facts
            items={[
              ["Status", <AccountStatus key="status" user={user} />],
              ["Portal", portals[user.role].label],
              ["Joined", day(user.createdAt)],
              ["Last seen", user.lastSeenAt ? ago(user.lastSeenAt) : "Signed out"],
            ]}
          />
          {user.id !== me.id && (
            <Select
              label="Change portal"
              value={user.role}
              choices={PORTALS.filter((portal) => portal !== "hod" || promotable || user.role === "hod").map((portal) => [portal, portals[portal].label])}
              onChange={(role) => {
                if (role === user.role || !isPortal(role)) return;
                if (role === "admin" || role === "hod" || user.department) return setAsking(role);
                void submit(() => change({ role }, `${user.name} now uses the ${portalName[role]} portal`));
              }}
            />
          )}
          <Places user={user} onLeave={onClose} />
          <View>
            <Text medium accessibilityRole="header">
              Recent activity
            </Text>
            {!user.activities?.length && (
              <Text size="sm" tone="muted" style={{ marginTop: 4 }}>
                Nothing yet
              </Text>
            )}
            {user.activities?.map((event, index) => (
              <View key={event.id} style={{ flexDirection: "row", gap: 16, paddingVertical: 9, borderTopWidth: index ? 1 : 0, borderColor: colors.line }}>
                <Text size="sm" style={{ flex: 1 }}>
                  {activityLabel(event)}
                </Text>
                <Text size="sm" tone="muted">
                  {ago(event.createdAt)}
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
    </Sheet>
  );
};

export default function Users() {
  const me = useUser();
  const colors = useColors();
  const [search, setSearch] = useState("");
  const router = useRouter();
  // In the address, so other screens can lead to someone.
  const { status = "", user: open } = useLocalSearchParams<{ status?: string; user?: string }>();
  const setOpen = (user: string) => router.setParams({ user });
  const [role, setRole] = useState("");
  const [sort, setSort] = useState("createdAt desc");
  const [sortBy, sortOrder] = sort.split(" ");
  const list = useList<AdminUser>("admin/users", { search: useDebounced(search.trim()), role, status, sortBy, sortOrder });
  const { rows, total } = list;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={rows}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 28, width: "100%", maxWidth: 760, alignSelf: "center" }}
        refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isPlaceholderData && !list.isFetchingNextPage} onRefresh={() => void list.refetch()} colors={[colors.accent]} tintColor={colors.muted} progressBackgroundColor={colors.card} />}
        onEndReachedThreshold={0.6}
        onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && void list.fetchNextPage()}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 12 }}>
            <SearchBox value={search} onChange={setSearch} placeholder="Name or email" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
              <Filter label="Sort by" all={null} value={sort} choices={[["createdAt desc", "Newest first"], ["createdAt asc", "Oldest first"], ["name asc", "Name"]]} onChange={setSort} />
              <Filter label="Portal" value={role} choices={PORTALS.map((portal) => [portal, portals[portal].label])} onChange={setRole} />
              <Filter label="Status" value={status} choices={Object.entries(accountStatusLabel)} onChange={(next) => router.setParams({ status: next })} />
            </ScrollView>
            {rows.length > 0 && (
              <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
                {number(total)} {total === 1 ? "account" : "accounts"}
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          list.isPending ? <Loading rows={8} /> : list.error ? <Failed error={list.error} retry={list.refetch} /> : status === "waiting" && !search && !role ? (
            <Empty drawing="graduate" title="Nobody is waiting">
              New accounts appear here once they have confirmed their email address.
            </Empty>
          ) : (
            <Empty drawing="search" title="No accounts match">
              Try a different search or fewer filters.
            </Empty>
          )
        }
        ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={colors.muted} style={{ paddingVertical: 16 }} /> : undefined}
        renderItem={({ item, index }) => {
          const last = index === rows.length - 1;
          const waiting = accountStatus(item) === "waiting";
          return (
            <Slab index={index} last={last} faded={list.isPlaceholderData}>
              <Row last={last || waiting} style={{ minHeight: 66 }} onPress={() => setOpen(item.id)}>
                <Avatar person={{ ...item, from: "users" }} size={42} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1}>
                    {item.name}
                    {item.id === me.id && <Text tone="muted"> (you)</Text>}
                  </Text>
                  <Text size="sm" tone="muted" numberOfLines={1}>
                    {item.email}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <AccountStatus user={item} />
                  <Text size="sm" tone="muted">
                    {portals[item.role].label}
                  </Text>
                </View>
              </Row>
              {waiting && (
                <View style={{ paddingLeft: 72, paddingBottom: 14, borderBottomWidth: last ? 0 : 1, borderColor: colors.rule }}>
                  <ApprovalButtons user={item} />
                </View>
              )}
            </Slab>
          );
        }}
      />
      {open && <UserSheet id={open} onClose={() => setOpen("")} />}
    </View>
  );
}

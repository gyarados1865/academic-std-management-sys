import { activityLabel, ago, day, number } from "@shared/format";
import type { AdminUser } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { Filter, SearchBox } from "@/components/fields";
import { Confirm, Sheet } from "@/components/sheet";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Empty, Facts, Failed, Loading, Notice, Row, Slab, StatusDot } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useDebounced, useList, useSubmit, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const Status = ({ suspendedAt, emailVerified }: AdminUser) =>
  suspendedAt ? <StatusDot tone="red">Suspended</StatusDot> : emailVerified ? <StatusDot tone="green">Active</StatusDot> : <StatusDot tone="amber">Not confirmed</StatusDot>;

const refresh = () => queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === "admin" || queryKey[1] === "admin/users" });

const UserSheet = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const me = useUser();
  const colors = useColors();
  const toast = useToast();
  const [asking, setAsking] = useState<"suspend" | "delete" | "admin" | null>(null);
  const query = useQuery({ queryKey: ["admin", "user", id], queryFn: () => api<{ data: AdminUser }>(`/admin/users/${id}`).then(({ data }) => data) });
  const path = `/admin/users/${id}`;
  const { submit, busy, message } = useSubmit((action: () => Promise<unknown>) => action());

  const change = async (body: object, done: string) => {
    await api(path, { method: "PATCH", body });
    await refresh();
    toast(done);
  };

  const user = query.data;
  const cancel = () => setAsking(null);
  if (user && asking === "suspend")
    return (
      <Confirm
        title={`Suspend ${user.name}?`}
        action="Suspend account"
        body="They'll be signed out everywhere and can't sign in again until you restore the account. Their records are kept."
        onClose={cancel}
        onConfirm={() => change({ suspended: true }, "Account suspended")}
      />
    );
  if (user && asking === "admin")
    return (
      <Confirm
        title={`Make ${user.name} an admin?`}
        action="Make admin"
        body="Admins can suspend, restore and delete accounts, and see the activity overview. They can't open anyone's records."
        onClose={cancel}
        onConfirm={() => change({ role: "admin" }, `${user.name} is now an admin`)}
      />
    );
  if (user && asking === "delete")
    return (
      <Confirm
        title={`Delete ${user.name}'s account?`}
        action="Delete account"
        body={`The account and its ${number(Object.values(user.records).reduce((sum, count) => sum + count, 0))} records will be deleted for good. If you only want to stop them signing in, suspend the account instead.`}
        onClose={cancel}
        onConfirm={async () => {
          await api(path, { method: "DELETE" });
          onClose();
          await refresh();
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
            <Button variant="danger" style={{ marginRight: "auto" }} onPress={() => setAsking("delete")}>
              Delete
            </Button>
            {user.lastSeenAt && (
              <Button
                variant="secondary"
                busy={busy}
                onPress={() =>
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
              <Button variant="secondary" busy={busy} onPress={() => submit(() => change({ role: "user" }, `${user.name} is no longer an admin`))}>
                Remove admin
              </Button>
            ) : (
              <Button variant="secondary" onPress={() => setAsking("admin")}>
                Make admin
              </Button>
            )}
            {user.suspendedAt ? (
              <Button busy={busy} onPress={() => submit(() => change({ suspended: false }, "Account restored"))}>
                Restore
              </Button>
            ) : (
              <Button variant="secondary" onPress={() => setAsking("suspend")}>
                Suspend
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
              ["Status", <Status key="status" {...user} />],
              ["Role", user.role === "admin" ? "Admin" : "User"],
              ["Joined", day(user.createdAt)],
              ["Last seen", user.lastSeenAt ? ago(user.lastSeenAt) : "Signed out"],
              ["Students", number(user.records.students)],
              ["Subjects", number(user.records.subjects)],
              ["Attendance marks", number(user.records.attendances)],
              ["Results", number(user.records.results)],
            ]}
          />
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
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("createdAt desc");
  const [open, setOpen] = useState<string | null>(null);
  const [sortBy, sortOrder] = sort.split(" ");
  const list = useList<AdminUser>("admin/users", { search: useDebounced(search.trim()), role, status, sortBy, sortOrder });
  const { rows, total } = list;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={rows}
        keyExtractor={({ id }) => id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 40, width: "100%", maxWidth: 760, alignSelf: "center" }}
        refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isPlaceholderData && !list.isFetchingNextPage} onRefresh={() => void list.refetch()} colors={[colors.accent]} tintColor={colors.muted} progressBackgroundColor={colors.card} />}
        onEndReachedThreshold={0.6}
        onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && void list.fetchNextPage()}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 12 }}>
            <Text size="sm" tone="text2">
              Accounts and totals. What's inside a workspace stays private to its owner.
            </Text>
            <SearchBox value={search} onChange={setSearch} placeholder="Name or email" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              <Filter label="Sort by" all={null} value={sort} choices={[["createdAt desc", "Newest first"], ["createdAt asc", "Oldest first"], ["name asc", "Name"]]} onChange={setSort} />
              <Filter label="Role" value={role} choices={[["user", "User"], ["admin", "Admin"]]} onChange={setRole} />
              <Filter label="Status" value={status} choices={[["active", "Active"], ["suspended", "Suspended"], ["unconfirmed", "Not confirmed"]]} onChange={setStatus} />
            </ScrollView>
            {rows.length > 0 && (
              <Text size="sm" tone="muted">
                {number(total)} {total === 1 ? "account" : "accounts"}
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={list.isPending ? <Loading rows={8} /> : list.error ? <Failed error={list.error} retry={list.refetch} /> : <Empty drawing="search" title="No accounts match">Try a different search or fewer filters.</Empty>}
        ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={colors.muted} style={{ paddingVertical: 16 }} /> : undefined}
        renderItem={({ item, index }) => {
          const last = index === rows.length - 1;
          return (
            <Slab index={index} last={last} faded={list.isPlaceholderData}>
              <Row last={last} style={{ minHeight: 64 }} onPress={() => setOpen(item.id)}>
                <Avatar person={item} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1}>
                    {item.name}
                    {item.id === me.id ? <Text tone="muted"> (you)</Text> : item.role === "admin" ? <Text tone="muted"> Admin</Text> : null}
                  </Text>
                  <Text size="sm" tone="muted" numberOfLines={1}>
                    {item.email}
                  </Text>
                </View>
                <Status {...item} />
              </Row>
            </Slab>
          );
        }}
      />
      {open && <UserSheet id={open} onClose={() => setOpen(null)} />}
    </View>
  );
}

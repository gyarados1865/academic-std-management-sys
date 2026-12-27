import { ago, number, shortDay } from "@shared/format";
import { portals } from "@shared/portals";
import type { AdminActivity } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { type Href, useRouter } from "expo-router";
import ActivityIcon from "lucide-react-native/icons/activity";
import Building2 from "lucide-react-native/icons/building-2";
import ChartLine from "lucide-react-native/icons/chart-line";
import UserCheck from "lucide-react-native/icons/user-check";
import UserPlus from "lucide-react-native/icons/user-plus";
import { Pressable, View } from "react-native";

import { AccountStatus, ApprovalButtons } from "@/components/approval";
import { Avatar } from "@/components/avatar";
import { CardHead, Line } from "@/components/board";
import { Shares } from "@/components/charts";
import { Drawing } from "@/components/drawing";
import { Hero, HeroPill } from "@/components/hero";
import { Banner } from "@/components/portal";
import { Text } from "@/components/text";
import { Tile, Tiles } from "@/components/tile";
import { Button, Card, Failed, Loading, Page } from "@/components/ui";
import { api } from "@/lib/api";
import { useAdminOverview } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

export default function AdminOverview() {
  const router = useRouter();
  const colors = useColors();
  const query = useAdminOverview();
  const week = useQuery({ queryKey: ["admin", "activity", "7"], queryFn: () => api<{ data: AdminActivity }>("/admin/activity", { query: { days: 7 } }).then(({ data }) => data) });
  const refresh = () => Promise.all([query.refetch(), week.refetch()]);
  if (!query.data) return <Page>{query.error ? <Failed error={query.error} retry={refresh} /> : <Loading rows={8} />}</Page>;

  const { people, totals, waiting, newest } = query.data;
  const all = Object.values(people).reduce((sum, count) => sum + count, 0);
  const kept: [string, number, Href][] = [
    ["Departments", totals.departments, "/admin/departments"],
    ["Subjects", totals.classes, "/records/subjects"],
    ["Attendance marks", totals.attendances, "/records/attendances"],
    ["Results", totals.results, "/records/results"],
  ];
  return (
    <Page refresh={refresh} refreshing={query.isRefetching}>
      <Hero
        label="People active"
        period="Last 7 days"
        value={totals.activeUsers}
        pill={totals.newUsers ? <HeroPill arrow good>{`${totals.newUsers} new`}</HeroPill> : null}
        compare={totals.newUsers ? `${totals.newUsers === 1 ? "account" : "accounts"} this week` : "No new accounts this week"}
        points={(week.data?.daily ?? []).map(({ date, active }) => ({ label: shortDay(date), title: shortDay(date), value: active }))}
        name="People active each day"
        links={[
          { to: "/admin/users?status=waiting", label: "Approve", icon: UserCheck, count: totals.waiting },
          { to: "/admin/departments", label: "Departments", icon: Building2, count: totals.headless },
          { to: "/analytics", label: "Analytics", icon: ChartLine },
          { to: "/activity", label: "Activity", icon: ActivityIcon },
        ]}
      />
      <Banner
        portal="admin"
        title={totals.waiting ? `${totals.waiting} ${totals.waiting === 1 ? "account is" : "accounts are"} waiting for you` : "Nobody is waiting"}
        note={totals.waiting ? "They get in once you approve them" : "New accounts appear here for your approval"}
      >
        {totals.waiting > 0 && <Button onPress={() => router.navigate("/admin/users?status=waiting")}>Look at all</Button>}
      </Banner>
      <Card>
        <CardHead title="Waiting for approval" />
        {waiting.length === 0 && (
          <View style={{ alignItems: "center", gap: 12, paddingBottom: 16 }}>
            <Drawing name="graduate" width={150} />
            <Text size="sm" tone="muted">
              Everyone has an answer
            </Text>
          </View>
        )}
        {waiting.map((user, index) => (
          <View key={user.id} style={{ gap: 12, paddingVertical: 14, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Avatar person={{ ...user, from: "users" }} size={42} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1}>
                  <Text medium>{user.name}</Text>
                  <Text size="sm" tone="text2">
                    {"  "}
                    {portals[user.role].label}
                  </Text>
                </Text>
                <Text size="sm" tone="muted" numberOfLines={1}>
                  {user.email}
                </Text>
              </View>
            </View>
            <ApprovalButtons user={user} />
          </View>
        ))}
      </Card>
      <Card>
        <CardHead title="This week" />
        <Tiles>
          <Tile to="/admin/users?status=" tone="violet" icon={UserPlus} title={`${number(totals.newUsers)} new`}>
            {`${totals.newUsers === 1 ? "Account" : "Accounts"} created`}
          </Tile>
          <Tile to="/admin/departments" tone="peach" icon={Building2} title={!totals.departments ? "No departments" : totals.headless ? `${number(totals.headless)} without a head` : "All led"}>
            {!totals.departments ? "Add the first one" : totals.headless ? `${totals.headless === 1 ? "Department needs" : "Departments need"} someone` : "Every department has a head"}
          </Tile>
        </Tiles>
        <View style={{ marginTop: 10 }}>
          {kept.map(([label, count, to], index) => (
            <Pressable key={label} accessibilityRole="link" onPress={() => router.navigate(to)} style={({ pressed }) => ({ flexDirection: "row", paddingVertical: 11, borderTopWidth: index ? 1 : 0, borderColor: colors.rule, opacity: pressed ? 0.6 : 1 })}>
              <Text tone="text2" style={{ flex: 1 }}>
                {label}
              </Text>
              <Text medium tnum>
                {number(count)}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>
      <Card>
        <CardHead title="People by portal" note={`${number(all)} active ${all === 1 ? "account" : "accounts"}`} />
        <Shares
          name="People by portal"
          parts={[
            { label: "Students", value: people.student, tone: "accent" },
            { label: "Teachers", value: people.teacher, tone: "accent" },
            { label: "HODs", value: people.hod, tone: "accent" },
            { label: "Admins", value: people.admin, tone: "accent" },
          ]}
        />
      </Card>
      <Card>
        <CardHead title="Newest accounts" to="/admin/users?status=" />
        {newest.map((user) => (
          <Line key={user.id} onPress={() => router.navigate(`/admin/users?status=&user=${user.id}`)} lead={<Avatar person={{ ...user, from: "users" }} size={42} />} title={user.name} note={`${portals[user.role].label}, ${ago(user.createdAt)}`} valueNote={<AccountStatus user={user} />} />
        ))}
      </Card>
    </Page>
  );
}

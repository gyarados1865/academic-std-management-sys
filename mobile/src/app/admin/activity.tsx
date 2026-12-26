import { activityLabel, activityTotalLabel, ago, number, shortDay } from "@shared/format";
import type { AdminActivity } from "@shared/types";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";

import { ChartCard, LineChart } from "@/components/charts";
import { Stat, StatGrid } from "@/components/stats";
import { Text } from "@/components/text";
import { Card, Failed, Loading, Page, Segmented } from "@/components/ui";
import { api } from "@/lib/api";
import { useColors } from "@/lib/theme";

export default function Activity() {
  const colors = useColors();
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const query = useQuery({
    queryKey: ["admin", "activity", days],
    queryFn: () => api<{ data: AdminActivity }>("/admin/activity", { query: { days } }).then(({ data }) => data),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const line = (index: number) => ({ flexDirection: "row" as const, gap: 16, paddingVertical: 9, borderTopWidth: index ? 1 : 0, borderColor: colors.line });

  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching && !query.isPlaceholderData}>
      <Text size="sm" tone="text2">
        How the whole site is being used. Days are in UTC.
      </Text>
      <Segmented label="Period" value={days} onChange={setDays} options={[["7", "7 days"], ["30", "30 days"], ["90", "90 days"]]} />
      {query.error && !data ? (
        <Failed error={query.error} retry={query.refetch} />
      ) : !data ? (
        <Loading rows={8} />
      ) : (
        <View style={{ gap: 12, opacity: query.isPlaceholderData ? 0.6 : 1 }}>
          <StatGrid>
            <Stat label="Accounts" value={number(data.totals.users)} />
            <Stat label="New accounts" value={number(data.totals.newUsers)}>{`in the last ${data.days} days`}</Stat>
            <Stat label="People active" value={number(data.totals.activeUsers)}>{`in the last ${data.days} days`}</Stat>
            <Stat label="Suspended" value={number(data.totals.suspended)} />
          </StatGrid>
          <ChartCard
            title="People active each day"
            empty="No activity yet"
            columns={[{ label: "Day" }, { label: "Active", numeric: true }, { label: "New", numeric: true }]}
            rows={data.daily.map(({ date, active, signUps }) => [shortDay(date), number(active), number(signUps)])}
          >
            <LineChart
              zero
              name="People active each day"
              points={data.daily.map(({ date, active, signUps }) => ({ label: shortDay(date), title: shortDay(date), value: active, detail: `${number(signUps)} new ${signUps === 1 ? "account" : "accounts"}` }))}
            />
          </ChartCard>
          <Card>
            <Text medium accessibilityRole="header" style={{ marginBottom: 4 }}>
              What people did
            </Text>
            {data.actions.length === 0 && (
              <Text size="sm" tone="muted" style={{ textAlign: "center", paddingVertical: 24 }}>
                Nothing in this period
              </Text>
            )}
            {data.actions.map((action, index) => (
              <View key={`${action.action} ${action.resource}`} style={line(index)}>
                <Text size="sm" style={{ flex: 1 }}>
                  {activityTotalLabel(action)}
                </Text>
                <Text size="sm" mono>
                  {number(action.count)}
                </Text>
              </View>
            ))}
          </Card>
          <Card>
            <Text medium accessibilityRole="header" style={{ marginBottom: 4 }}>
              Latest
            </Text>
            {data.recent.length === 0 && (
              <Text size="sm" tone="muted" style={{ textAlign: "center", paddingVertical: 24 }}>
                Nothing yet
              </Text>
            )}
            {data.recent.map((event, index) => (
              <View key={event.id} style={line(index)}>
                <View style={{ flex: 1 }}>
                  <Text size="sm">{activityLabel(event)}</Text>
                  <Text size="sm" tone="muted" numberOfLines={1}>
                    {event.user?.email ?? "Deleted account"}
                  </Text>
                </View>
                <Text size="sm" tone="muted">
                  {ago(event.createdAt)}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      )}
    </Page>
  );
}

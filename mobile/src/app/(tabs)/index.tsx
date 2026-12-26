import { daysAgo, longDay, number, percent, today } from "@shared/format";
import { isNewWorkspace, setupSteps } from "@shared/setup";
import { trendPoints } from "@shared/trend";
import type { Analytics, Options } from "@shared/types";
import { Tabs } from "expo-router/js-tabs";
import { useRouter } from "expo-router";
import Check from "lucide-react-native/icons/check";
import { View } from "react-native";

import { ChartCard, LineChart } from "@/components/charts";
import { BelowMinimum, Change, Stat, StatGrid } from "@/components/stats";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Card, Failed, Loading, Notice, Page, Row } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useAnalytics, useOptions, useSubmit } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const Setup = ({ options, analytics }: { options: Options; analytics: Analytics }) => {
  const router = useRouter();
  const colors = useColors();
  const toast = useToast();
  const { submit, busy, message } = useSubmit(async () => {
    await api("/account/sample-data", { method: "POST" });
    await queryClient.invalidateQueries();
    toast("Sample data added. Clear it any time from your account");
  });
  const steps = setupSteps(options, analytics);
  const current = steps.findIndex((step) => !step.done);

  return (
    <>
      <Text tone="text2">Six short steps, then you can mark your first register.</Text>
      <Card flush>
        {steps.map(({ resource, label, note, done }, index) => (
          <Row key={resource} last={index === steps.length - 1} accessibilityLabel={`${label}${done ? ", done" : ""}`} onPress={() => router.push(`/records/${resource}`)} style={{ paddingLeft: 0, paddingVertical: 0, minHeight: 64 }}>
            <View style={{ width: 48, alignSelf: "stretch", alignItems: "center", justifyContent: "center", borderRightWidth: 1, borderColor: colors.margin }}>
              {done ? (
                <Check size={18} strokeWidth={2} color={colors.present} />
              ) : (
                <Text size="sm" mono tone="muted">
                  {index + 1}
                </Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text tone={done ? "muted" : "text"}>{label}</Text>
              <Text size="sm" tone="muted">
                {note}
              </Text>
            </View>
            {index === current && (
              <Text medium tone="accentText">
                Start
              </Text>
            )}
          </Row>
        ))}
      </Card>
      {options.departments.length === 0 && (
        <>
          <Text size="sm" tone="text2" style={{ marginTop: 8 }}>
            Just looking around? Fill the workspace with an example term.
          </Text>
          <Button variant="secondary" busy={busy} onPress={() => submit()}>
            {busy ? "Adding" : "Add sample data"}
          </Button>
          {message ? <Notice>{message}</Notice> : null}
        </>
      )}
    </>
  );
};

export default function Overview() {
  const router = useRouter();
  const analytics = useAnalytics({ from: daysAgo(83), to: today(), today: today() });
  const options = useOptions();
  const refresh = () => Promise.all([analytics.refetch(), options.refetch()]);
  const failed = (!analytics.data && analytics.error) || (!options.data && options.error);
  const data = analytics.data;
  const isNew = data && isNewWorkspace(data);

  return (
    <Page refresh={refresh} refreshing={analytics.isRefetching}>
      <Tabs.Screen options={{ headerTitle: isNew ? "Set up your workspace" : longDay(today()) }} />
      {failed ? (
        <Failed error={failed} retry={refresh} />
      ) : !data || !options.data ? (
        <Loading rows={8} />
      ) : isNew ? (
        <Setup options={options.data} analytics={data} />
      ) : (
        <>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Button style={{ flex: 1 }} onPress={() => router.navigate("/attendance")}>
              Mark attendance
            </Button>
            <Button variant="secondary" style={{ flex: 1 }} onPress={() => router.navigate("/results")}>
              Enter marks
            </Button>
          </View>
          <StatGrid>
            <Stat label="Attendance" value={percent(data.attendance.rate)}>
              {data.attendance.previousRate === null ? (
                "Last 12 weeks"
              ) : (
                <>
                  <Change now={data.attendance.rate} before={data.attendance.previousRate} /> vs the 12 weeks before
                </>
              )}
            </Stat>
            <Stat label="Average result" value={percent(data.results.average)}>
              {data.results.total ? `${percent(data.results.passRate)} passed` : "No results yet"}
            </Stat>
            <Stat label="Active students" value={number(data.counts.students)}>
              {`in ${data.counts.departments} ${data.counts.departments === 1 ? "department" : "departments"}`}
            </Stat>
            <Stat label="Registers today" value={data.counts.markedToday}>
              {`of ${data.counts.classes} ${data.counts.classes === 1 ? "class" : "classes"}`}
            </Stat>
          </StatGrid>
          <ChartCard
            title="Attendance by week"
            empty="Mark a register to start the chart"
            columns={[{ label: "Week of" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
            rows={data.attendance.trend.map(({ total, rate }, index) => [trendPoints(data)[index]!.label, number(total), `${rate}%`])}
          >
            <LineChart name="Attendance by week" points={trendPoints(data)} unit="%" reference={{ value: data.minimumAttendance, label: `Minimum ${data.minimumAttendance}%` }} />
          </ChartCard>
          <BelowMinimum data={data} limit={6} />
        </>
      )}
    </Page>
  );
}

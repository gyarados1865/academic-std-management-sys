import { daysAgo, longDay, number, percent, today } from "@shared/format";
import { isNewWorkspace, setupSteps } from "@shared/setup";
import { attendanceParts, trendPoints } from "@shared/trend";
import type { Analytics, Options } from "@shared/types";
import { Tabs } from "expo-router/js-tabs";
import { useRouter } from "expo-router";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Check from "lucide-react-native/icons/check";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { ChartCard, Columns, Shares } from "@/components/charts";
import { Drawing } from "@/components/drawing";
import { BelowMinimum, Change, Stat, StatGrid } from "@/components/stats";
import { Text } from "@/components/text";
import { useToast } from "@/components/toast";
import { Button, Card, Failed, Loading, Notice, Page, Row } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useAnalytics, useOptions, useSubmit, useUser } from "@/lib/hooks";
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
      <View style={{ alignItems: "center", paddingTop: 4 }}>
        <Drawing name="register" width={210} />
      </View>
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

/** Attendance by week. The latest week is chosen until another one is pressed. */
const Weeks = ({ data }: { data: Analytics }) => {
  const points = trendPoints(data);
  const [chosen, setChosen] = useState<number | null>(null);
  const selected = Math.min(chosen ?? points.length - 1, points.length - 1);
  const week = points[selected];
  const before = points[selected - 1];
  return (
    <ChartCard
      title="Attendance by week"
      note={`The dashed line is your ${data.minimumAttendance}% minimum`}
      empty="Mark a register to start the chart"
      columns={[{ label: "Week of" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
      rows={data.attendance.trend.map(({ total, rate }, index) => [points[index]!.label, number(total), `${rate}%`])}
    >
      {week && (
        <>
          <Text size="sm" tone="text2" accessibilityLiveRegion="polite" style={{ marginBottom: 6 }}>
            <Text size="sm">{week.title}</Text>: {week.value}% of {week.detail}
            {before && (
              <>
                {". "}
                <Change now={week.value} before={before.value} /> vs the week before
              </>
            )}
          </Text>
          <Columns name="Attendance by week" points={points} selected={selected} onSelect={setChosen} minimum={data.minimumAttendance} />
        </>
      )}
    </ChartCard>
  );
};

/** The classes still waiting for today's register. There is no timetable, so every class with students counts. */
const NotMarked = ({ classes }: { classes: Analytics["classes"] }) => {
  const router = useRouter();
  const colors = useColors();
  const waiting = classes.filter(({ students, marked }) => marked < students);
  return (
    <Card flush>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14 }}>
        <Text medium accessibilityRole="header" style={{ flex: 1 }}>
          {waiting.length ? "Not marked today" : "Today"}
        </Text>
        {waiting.length > 0 && (
          <Text size="sm" tone="muted">
            {waiting.length} of {classes.length}
          </Text>
        )}
      </View>
      {waiting.length === 0 && (
        <View style={{ alignItems: "center", gap: 12, paddingBottom: 28 }}>
          <Drawing name="calendar" width={170} />
          <Text size="sm" tone="muted">
            Every register is marked today
          </Text>
        </View>
      )}
      {waiting.map(({ id, code, name, students, marked }, index) => (
        <Row key={id} last={index === waiting.length - 1} onPress={() => router.navigate({ pathname: "/attendance", params: { subject: id } })} style={{ minHeight: 60 }}>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1}>{name}</Text>
            <Text size="sm" tone="muted" numberOfLines={1}>
              {code}, {marked ? `${marked} of ${students} marked` : `${students} ${students === 1 ? "student" : "students"}`}
            </Text>
          </View>
          <Text size="sm" tone="accentText">
            Mark
          </Text>
          <ArrowRight size={16} color={colors.accentText} strokeWidth={1.5} />
        </Row>
      ))}
    </Card>
  );
};

export default function Overview() {
  const router = useRouter();
  const { id: userId, name } = useUser();
  const analytics = useAnalytics({ from: daysAgo(83), to: today(), today: today() });
  const options = useOptions();
  const refresh = () => Promise.all([analytics.refetch(), options.refetch()]);
  const failed = (!analytics.data && analytics.error) || (!options.data && options.error);
  const data = analytics.data;
  const isNew = data && isNewWorkspace(data);

  return (
    <Page refresh={refresh} refreshing={analytics.isRefetching}>
      <Tabs.Screen
        options={{
          headerTitle: isNew ? "Set up your workspace" : longDay(today()),
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Your account" hitSlop={8} onPress={() => router.push("/account")} style={{ marginRight: 16 }}>
              <Avatar person={{ id: userId, name }} />
            </Pressable>
          ),
        }}
      />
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
            <Stat label="Attendance" value={data.attendance.rate} unit="%">
              {data.attendance.previousRate === null ? (
                "Last 12 weeks"
              ) : (
                <>
                  <Change now={data.attendance.rate} before={data.attendance.previousRate} /> vs the 12 weeks before
                </>
              )}
            </Stat>
            <Stat label="Average result" value={data.results.average} unit="%">
              {data.results.total ? `${percent(data.results.passRate)} passed` : "No results yet"}
            </Stat>
            <Stat label="Active students" value={data.counts.students}>
              {`in ${data.counts.departments} ${data.counts.departments === 1 ? "department" : "departments"}`}
            </Stat>
            <Stat label="Registers today" value={data.counts.markedToday}>
              {`of ${data.counts.classes} ${data.counts.classes === 1 ? "class" : "classes"}`}
            </Stat>
          </StatGrid>
          <NotMarked classes={data.classes} />
          <Weeks data={data} />
          <BelowMinimum data={data} limit={6} />
          <Card>
            <Text medium accessibilityRole="header" style={{ marginBottom: 14 }}>
              Marks in the last 12 weeks
            </Text>
            {data.attendance.total ? (
              <Shares name="Marks in the last 12 weeks" parts={attendanceParts(data.attendance)} />
            ) : (
              <Text size="sm" tone="muted" style={{ textAlign: "center", paddingVertical: 24 }}>
                No attendance yet
              </Text>
            )}
          </Card>
        </>
      )}
    </Page>
  );
}

import { daysAgo, longDay, number, percent, today } from "@shared/format";
import { isNewWorkspace, setupSteps } from "@shared/setup";
import { attendanceParts, trendPoints } from "@shared/trend";
import type { Analytics, Options } from "@shared/types";
import { useRouter } from "expo-router";
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import ChartLine from "lucide-react-native/icons/chart-line";
import Check from "lucide-react-native/icons/check";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import Plus from "lucide-react-native/icons/plus";
import UserCheck from "lucide-react-native/icons/user-check";
import UserPlus from "lucide-react-native/icons/user-plus";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { CardHead, Line, Quiet } from "@/components/board";
import { ChartCard, Columns, Shares } from "@/components/charts";
import { Drawing } from "@/components/drawing";
import { Glow, hotFill } from "@/components/glow";
import { Hero, HeroPill } from "@/components/hero";
import { BelowMinimum, Change } from "@/components/stats";
import { Text } from "@/components/text";
import { Tile, Tiles, WideTile } from "@/components/tile";
import { useToast } from "@/components/toast";
import { Button, Card, Failed, Loading, Notice, Page, Row } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useAnalytics, useOptions, useRequests, useSubmit } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const plural = (count: number, one: string) => `${number(count)} ${one}${count === 1 ? "" : "s"}`;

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
      <View style={{ paddingHorizontal: 4 }}>
        <Text medium size="xl" accessibilityRole="header">
          Set up your workspace
        </Text>
        <Text tone="text2" style={{ marginTop: 4 }}>
          Six short steps, then you can mark your first register.
        </Text>
      </View>
      <Card flush>
        {steps.map(({ resource, label, note, done }, index) => (
          <Row key={resource} last={index === steps.length - 1} accessibilityLabel={`${label}${done ? ", done" : ""}`} onPress={() => router.push(`/records/${resource}`)} style={{ minHeight: 70 }}>
            <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised }}>
              {done ? (
                <Check size={18} strokeWidth={2} color={colors.present} />
              ) : (
                <Text medium tnum>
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
          <Text size="sm" tone="text2" style={{ marginTop: 8, marginLeft: 4 }}>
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

/** The next thing to do today: a register, marks, or nothing at all. */
const Today = ({ data }: { data: Analytics }) => {
  const router = useRouter();
  const { classes, results } = data;
  const waiting = classes.filter(({ students, marked }) => marked < students);
  const [next] = waiting;
  return (
    <Card>
      <CardHead title="Today" note={longDay(today())}>
        <Pressable accessibilityRole="button" accessibilityLabel="Add a student" onPress={() => router.navigate("/students?add=1")} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, overflow: "hidden", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}>
          <Glow stops={hotFill} />
          <View>
            <Plus size={20} color="#ffffff" strokeWidth={1.75} />
          </View>
        </Pressable>
      </CardHead>
      <Tiles>
        <Tile to="/attendance" tone="violet" icon={UserCheck} title="Mark a class">
          {waiting.length ? `${plural(waiting.length, "register")} left` : "All done today"}
        </Tile>
        <Tile to="/results" tone="peach" icon={NotebookPen} title="Enter marks">
          {results.total ? `${percent(results.average)} average` : "No results yet"}
        </Tile>
      </Tiles>
      <View style={{ marginTop: 10 }}>
        {next ? (
          <WideTile to={`/attendance?subject=${next.id}`} tone="lime" icon={CalendarDays} title={next.name}>
            {`${next.code}, ${next.marked ? `${next.marked} of ${next.students} marked` : `${plural(next.students, "student")} to mark`}`}
          </WideTile>
        ) : (
          <WideTile tone="lime" icon={CalendarCheck} title="Every register is marked">
            Nothing left for today
          </WideTile>
        )}
      </View>
    </Card>
  );
};

const SHORT = 5;

/** Every class with its attendance. The ones still waiting for today's register come first. */
const Classes = ({ data }: { data: Analytics }) => {
  const router = useRouter();
  const [all, setAll] = useState(false);
  const rates = new Map(data.attendance.bySubject.map(({ id, rate }) => [id, rate]));
  const done = ({ students, marked }: Analytics["classes"][number]) => marked >= students;
  const rows = [...data.classes].sort((a, b) => Number(done(a)) - Number(done(b)));
  return (
    <Card>
      <CardHead title="Classes" note={`${plural(data.counts.students, "active student")} in ${plural(data.counts.departments, "department")}`} />
      {rows.slice(0, all ? undefined : SHORT).map((row) => {
        const rate = rates.get(row.id);
        return (
          <Line
            key={row.id}
            onPress={() => router.navigate({ pathname: "/attendance", params: { subject: row.id } })}
            icon={done(row) ? Check : UserCheck}
            title={row.name}
            note={`${row.code}, ${done(row) ? "marked today" : row.marked ? `${row.marked} of ${row.students} marked` : "not marked today"}`}
            value={rate === undefined ? "–" : `${rate}%`}
            valueNote={plural(row.students, "student")}
            bad={rate !== undefined && rate < data.minimumAttendance}
          />
        );
      })}
      {rows.length > SHORT && (
        <Button variant="secondary" style={{ marginTop: 8 }} onPress={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </Button>
      )}
    </Card>
  );
};

export default function Overview() {
  const analytics = useAnalytics({ from: daysAgo(83), to: today(), today: today() });
  const options = useOptions();
  const requests = useRequests();
  const refresh = () => Promise.all([analytics.refetch(), options.refetch(), requests.refetch()]);
  const failed = (!analytics.data && analytics.error) || (!options.data && options.error);
  const data = analytics.data;

  if (failed || !data || !options.data) {
    return (
      <Page refresh={refresh} refreshing={analytics.isRefetching}>
        {failed ? <Failed error={failed} retry={refresh} /> : <Loading rows={8} />}
      </Page>
    );
  }
  if (isNewWorkspace(data)) {
    return (
      <Page refresh={refresh} refreshing={analytics.isRefetching}>
        <Setup options={options.data} analytics={data} />
      </Page>
    );
  }

  const { attendance, results } = data;
  const change = attendance.rate !== null && attendance.previousRate !== null ? Math.round((attendance.rate - attendance.previousRate) * 10) / 10 : null;
  const failing = results.grades.find(({ grade }) => grade === "F")?.count ?? 0;
  return (
    <Page refresh={refresh} refreshing={analytics.isRefetching}>
      <Hero
        label="Attendance"
        period="Last 12 weeks"
        value={attendance.rate}
        unit="%"
        pill={change ? <HeroPill arrow good={change > 0}>{`${Math.abs(change)} points`}</HeroPill> : null}
        compare={change === null ? (attendance.total ? "No earlier weeks to compare with" : "Mark a register to begin") : change === 0 ? "Same as the 12 weeks before" : "vs the 12 weeks before"}
        points={trendPoints(data)}
        pointUnit="%"
        name="Attendance by week"
        links={[
          { to: "/attendance", label: "Register", icon: UserCheck },
          { to: "/results", label: "Marks", icon: NotebookPen },
          { to: "/requests", label: "Requests", icon: UserPlus, count: requests.data?.filter(({ status }) => status === "PENDING").length },
          { to: "/analytics", label: "Analytics", icon: ChartLine },
        ]}
      />
      <Today data={data} />
      <Classes data={data} />
      <Card>
        <CardHead title="Marks taken" note={`${number(attendance.total)} in the last 12 weeks`} />
        {attendance.total ? <Shares name="Marks in the last 12 weeks" parts={attendanceParts(attendance)} /> : <Quiet>No attendance yet</Quiet>}
      </Card>
      <Weeks data={data} />
      <BelowMinimum data={data} limit={6} />
      {results.total > 0 && (
        <Card>
          <CardHead title="Results" note="Every subject you have entered marks for" to="/records/results" />
          <Shares
            name="Results"
            parts={[
              { label: "Passed", value: results.total - failing, tone: "accent" },
              { label: "Failed", value: failing, tone: "absent" },
            ]}
          />
        </Card>
      )}
    </Page>
  );
}

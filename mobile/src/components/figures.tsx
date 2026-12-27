import { daysAgo, number, plural, today } from "@shared/format";
import { attendanceParts, trendPoints } from "@shared/trend";
import type { Analytics } from "@shared/types";
import { useRouter } from "expo-router";
import Check from "lucide-react-native/icons/check";
import UserCheck from "lucide-react-native/icons/user-check";
import { type ReactNode, useState } from "react";

import { useAnalytics, useUser } from "@/lib/hooks";
import { CardHead, Line, Quiet } from "./board";
import { ChartCard, Columns, Shares } from "./charts";
import { Hero, type HeroLink, HeroPill } from "./hero";
import { BelowMinimum, Change } from "./stats";
import { Text } from "./text";
import { Button, Card } from "./ui";

/** The last twelve weeks, as both overviews show them. */
export const useTerm = () => useAnalytics({ from: daysAgo(83), to: today(), today: today() });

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
      note={data.minimumAttendance === null ? undefined : `The dashed line is the ${data.minimumAttendance}% minimum`}
      empty="The first register starts the chart"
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

const SHORT = 5;
export const isMarked = ({ students, marked }: Analytics["classes"][number]) => marked >= students;

/** Every class with its attendance. The ones still waiting for today's register come first. */
export const Classes = ({ data, note }: { data: Analytics; note: string }) => {
  const router = useRouter();
  const isHead = useUser().role === "hod";
  const [all, setAll] = useState(false);
  const rates = new Map(data.attendance.bySubject.map(({ id, rate }) => [id, rate]));
  const rows = [...data.classes].sort((a, b) => Number(isMarked(a)) - Number(isMarked(b)));
  return (
    <Card>
      <CardHead title="Classes" note={note} />
      {rows.length === 0 && <Quiet>Every subject with students is listed here</Quiet>}
      {rows.slice(0, all ? undefined : SHORT).map((row) => {
        const rate = rates.get(row.id);
        return (
          <Line
            key={row.id}
            onPress={() => router.navigate({ pathname: isHead ? "/registers" : "/attendance", params: { subject: row.id } })}
            icon={isMarked(row) ? Check : UserCheck}
            title={row.name}
            note={`${isHead ? (row.teacher ?? "No teacher yet") : row.code}, ${isMarked(row) ? "marked" : row.marked ? `${row.marked} of ${row.students} marked` : "not marked"}`}
            value={rate === undefined ? "–" : `${rate}%`}
            valueNote={plural(row.students, "student")}
            bad={rate !== undefined && data.minimumAttendance !== null && rate < data.minimumAttendance}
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

/** Attendance first, then what is next, then the results. For one teacher's classes, or the whole department. */
export const Figures = ({ data, links, children }: { data: Analytics; links: HeroLink[]; children: ReactNode }) => {
  const { attendance, results } = data;
  const change = attendance.rate !== null && attendance.previousRate !== null ? Math.round((attendance.rate - attendance.previousRate) * 10) / 10 : null;
  const failing = results.grades.find(({ grade }) => grade === "F")?.count ?? 0;
  return (
    <>
      <Hero
        label="Attendance"
        period="Last 12 weeks"
        value={attendance.rate}
        unit="%"
        pill={change ? <HeroPill arrow good={change > 0}>{`${Math.abs(change)} points`}</HeroPill> : null}
        compare={change === null ? (attendance.total ? "No earlier weeks to compare with" : "Starts with the first register") : change === 0 ? "Same as the 12 weeks before" : "vs the 12 weeks before"}
        points={trendPoints(data)}
        pointUnit="%"
        name="Attendance by week"
        links={links}
      />
      {children}
      <Card>
        <CardHead title="Marks taken" note={`${number(attendance.total)} in the last 12 weeks`} />
        {attendance.total ? <Shares name="Marks in the last 12 weeks" parts={attendanceParts(attendance)} /> : <Quiet>No attendance yet</Quiet>}
      </Card>
      <Weeks data={data} />
      <BelowMinimum data={data} limit={6} />
      {results.total > 0 && (
        <Card>
          <CardHead title="Results" note="Every subject with marks so far" to="/records/results" />
          <Shares
            name="Results"
            parts={[
              { label: "Passed", value: results.total - failing, tone: "accent" },
              { label: "Failed", value: failing, tone: "absent" },
            ]}
          />
        </Card>
      )}
    </>
  );
};

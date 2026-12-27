import { daysAgo, gradeLabel, number, plural, today } from "@shared/format";
import { analyticsFilters as filters, analyticsNote, bandBars, bandNote, lowestPoint, weekdayNote, weekdayPoints } from "@shared/insights";
import { choicesFor, clearedBy, narrow } from "@shared/resources";
import { attendanceParts, bucketName, periods, trendPoints } from "@shared/trend";
import type { Analytics as Data } from "@shared/types";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";

import { ChartCard, ColumnChart, Columns, LineChart, Shares } from "@/components/charts";
import { Compare } from "@/components/compare";
import { DateField } from "@/components/date-field";
import { Filter } from "@/components/fields";
import { BelowMinimum, Change, Stat, StatGrid, StudentList } from "@/components/stats";
import { Text } from "@/components/text";
import { Failed, Loading, Page } from "@/components/ui";
import { useAnalytics, useOptions, useUser } from "@/lib/hooks";

/** The days of the week side by side. It opens on the lowest one. */
const Weekdays = ({ data }: { data: Data }) => {
  const points = weekdayPoints(data);
  const [chosen, setChosen] = useState<string | null>(null);
  const picked = points.findIndex(({ title }) => title === chosen);
  return (
    <ChartCard
      title="Attendance by weekday"
      note={weekdayNote(points)}
      empty="No attendance in this period"
      columns={[{ label: "Day" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
      rows={data.attendance.weekdays.map(({ total, rate }, index) => [points[index]!.title, number(total), `${rate}%`])}
    >
      <Columns name="Attendance by weekday" points={points} selected={picked < 0 ? lowestPoint(points) : picked} onSelect={(index) => setChosen(points[index]!.title)} minimum={data.minimumAttendance} />
    </ChartCard>
  );
};

const Figures = ({ data }: { data: Data }) => {
  const points = trendPoints(data);
  const bands = bandBars(data);
  const { attendance, results, minimumAttendance } = data;
  const trend = `Attendance by ${bucketName[data.bucket]}`;
  return (
    <>
      <StatGrid>
        <Stat label="Attendance" value={attendance.rate} unit="%">
          {attendance.previousRate !== null && (
            <>
              <Change now={attendance.rate} before={attendance.previousRate} /> vs the period before
            </>
          )}
        </Stat>
        <Stat label="Marks taken" value={attendance.total}>
          {attendance.total > 0 && `${number(attendance.late)} late, ${number(attendance.absent)} absent`}
        </Stat>
        <Stat label="Average result" value={results.average} unit="%">
          {results.total > 0 && `${number(results.total)} results, all dates`}
        </Stat>
        <Stat label="Passed" value={results.passRate} unit="%">
          {results.total > 0 && "Grade D or higher"}
        </Stat>
      </StatGrid>
      <ChartCard
        title={trend}
        empty="No attendance in this period"
        columns={[{ label: data.bucket === "week" ? "Week of" : data.bucket === "month" ? "Month" : "Day" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
        rows={attendance.trend.map(({ total, rate }, index) => [points[index]!.title, number(total), `${rate}%`])}
      >
        <LineChart name={trend} points={points} unit="%" reference={minimumAttendance === null ? undefined : { value: minimumAttendance, label: `Minimum ${minimumAttendance}%` }} />
      </ChartCard>
      <ChartCard
        title="All marks"
        note={attendance.total ? `${plural(data.counts.students, "student")} in ${plural(data.counts.classes, "subject")}, with ${plural(data.counts.teachers, "teacher")}` : undefined}
        empty="No attendance in this period"
        columns={[{ label: "Mark" }, { label: "Marks", numeric: true }]}
        rows={attendance.total ? attendanceParts(attendance).map(({ label, value }) => [label, number(value)]) : []}
      >
        <Shares name="All marks" parts={attendanceParts(attendance)} />
      </ChartCard>
      <Compare data={data} />
      <Weekdays data={data} />
      <ChartCard
        title="Students by attendance"
        note={bandNote(data)}
        empty="No attendance in this period"
        columns={[{ label: "Classes attended" }, { label: "Students", numeric: true }, { label: "Average", numeric: true }]}
        rows={attendance.total ? bands.map(({ label, value, average }) => [label, number(value), average === null ? "–" : `${average}%`]) : []}
      >
        <ColumnChart name="Students by attendance" bars={bands} />
      </ChartCard>
      <BelowMinimum data={data} />
      <StudentList
        title="Failed a subject"
        note="Most subjects first, all dates"
        total={results.failing.total}
        students={results.failing.students}
        empty={results.total ? "Everyone passed" : "No results yet"}
        figure={({ failed, total, average }) => ({ value: `${failed} of ${total}`, note: `${average}% average`, bad: true })}
      />
      <ChartCard
        title="Grades"
        note="How many results got each grade"
        empty="No results yet"
        columns={[{ label: "Grade" }, { label: "Results", numeric: true }]}
        rows={results.total ? results.grades.map(({ grade, count }) => [gradeLabel(grade), number(count)]) : []}
      >
        <ColumnChart name="Grades" bars={results.grades.map(({ grade, count }) => ({ label: gradeLabel(grade), value: count }))} />
      </ChartCard>
      <StudentList title="Best results" note="By average, all dates" students={results.top} empty="No results yet" figure={({ average, total }) => ({ value: `${average}%`, note: plural(total, "result") })} />
    </>
  );
};

export default function Analytics() {
  const start = useLocalSearchParams<Record<string, string>>();
  const { role } = useUser();
  const [period, setPeriod] = useState("90");
  const [dates, setDates] = useState({ from: daysAgo(89), to: today() });
  const [chosen, setChosen] = useState<Record<string, string>>(() => Object.fromEntries(filters.map(({ name }) => [name, start[name] ?? ""])));
  const custom = period === "custom";
  const { from, to } = custom ? dates : { from: daysAgo(Number(period) - 1), to: today() };

  const { data: options } = useOptions();
  const query = useAnalytics({ from, to, today: today(), ...chosen });
  const data = query.data;
  const left = options && narrow(options, chosen);

  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching && !query.isPlaceholderData}>
      <Text size="sm" tone="text2" style={{ marginLeft: 4 }}>
        {analyticsNote[role]}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
        <Filter label="Period" all={null} value={period} choices={periods} onChange={setPeriod} />
        {custom && (
          <>
            <DateField bare label="From" value={from} max={to} onChange={(value) => value && setDates({ ...dates, from: value })} />
            <DateField bare label="To" value={to} min={from} onChange={(value) => value && setDates({ ...dates, to: value })} />
          </>
        )}
        {filters.map(({ name, label, from: list }) => {
          // A choice of one is no choice.
          if (!options || !left || (options[list].length < 2 && !chosen[name])) return null;
          return (
            <Filter
              key={name}
              label={label}
              all={`All ${list}`}
              value={chosen[name]!}
              choices={choicesFor({ from: list }, left)}
              onChange={(value) => setChosen({ ...chosen, ...Object.fromEntries(clearedBy(name).map((below) => [below, ""])), [name]: value })}
            />
          );
        })}
      </ScrollView>
      {query.error && !data ? (
        <Failed error={query.error} retry={query.refetch} />
      ) : !data ? (
        <Loading rows={8} />
      ) : (
        <View style={{ gap: 12, opacity: query.isPlaceholderData ? 0.6 : 1 }}>
          <Figures data={data} />
        </View>
      )}
    </Page>
  );
}

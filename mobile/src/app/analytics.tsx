import { daysAgo, gradeLabel, number, today } from "@shared/format";
import { choicesFor } from "@shared/resources";
import { attendanceParts, bucketName, periods, trendPoints } from "@shared/trend";
import { useState } from "react";
import { ScrollView, View } from "react-native";

import { BarList, ChartCard, ColumnChart, LineChart, Shares } from "@/components/charts";
import { DateField } from "@/components/date-field";
import { Filter } from "@/components/fields";
import { BelowMinimum, Change, Stat, StatGrid } from "@/components/stats";
import { Failed, Loading, Page } from "@/components/ui";
import { useAnalytics, useOptions } from "@/lib/hooks";

export default function Analytics() {
  const [period, setPeriod] = useState("90");
  const [dates, setDates] = useState({ from: daysAgo(89), to: today() });
  const [semesterId, setSemester] = useState("");
  const [subjectId, setSubject] = useState("");
  const custom = period === "custom";
  const { from, to } = custom ? dates : { from: daysAgo(Number(period) - 1), to: today() };

  const { data: options } = useOptions();
  const query = useAnalytics({ from, to, today: today(), semesterId, subjectId });
  const data = query.data;

  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching && !query.isPlaceholderData}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
        <Filter label="Period" all={null} value={period} choices={periods} onChange={setPeriod} />
        {custom && (
          <>
            <DateField bare label="From" value={from} max={to} onChange={(value) => value && setDates({ ...dates, from: value })} />
            <DateField bare label="To" value={to} min={from} onChange={(value) => value && setDates({ ...dates, to: value })} />
          </>
        )}
        <Filter
          label="Semester"
          all="All semesters"
          value={semesterId}
          choices={choicesFor({ from: "semesters" }, options)}
          onChange={(id) => {
            setSemester(id);
            setSubject("");
          }}
        />
        <Filter
          label="Subject"
          all="All subjects"
          value={subjectId}
          choices={(options?.subjects ?? []).filter((subject) => !semesterId || subject.semesterId === semesterId).map(({ id, code, name }) => [id, `${code} ${name}`])}
          onChange={setSubject}
        />
      </ScrollView>

      {query.error && !data ? (
        <Failed error={query.error} retry={query.refetch} />
      ) : !data ? (
        <Loading rows={8} />
      ) : (
        <View style={{ gap: 12, opacity: query.isPlaceholderData ? 0.6 : 1 }}>
          <StatGrid>
            <Stat label="Attendance" value={data.attendance.rate} unit="%">
              {data.attendance.previousRate !== null && (
                <>
                  <Change now={data.attendance.rate} before={data.attendance.previousRate} /> vs the period before
                </>
              )}
            </Stat>
            <Stat label="Marks taken" value={data.attendance.total}>
              {data.attendance.total > 0 && `${number(data.attendance.late)} late`}
            </Stat>
            <Stat label="Average result" value={data.results.average} unit="%">
              {data.results.total > 0 && `${number(data.results.total)} results, all dates`}
            </Stat>
            <Stat label="Passed" value={data.results.passRate} unit="%">
              {data.results.total > 0 && "Grade D or higher"}
            </Stat>
          </StatGrid>
          <ChartCard
            title={`Attendance by ${bucketName[data.bucket]}`}
            empty="No attendance in this period"
            columns={[{ label: data.bucket === "week" ? "Week of" : data.bucket === "month" ? "Month" : "Day" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
            rows={data.attendance.trend.map(({ total, rate }, index) => [trendPoints(data)[index]!.title, number(total), `${rate}%`])}
          >
            <LineChart name={`Attendance by ${bucketName[data.bucket]}`} points={trendPoints(data)} unit="%" reference={{ value: data.minimumAttendance, label: `Minimum ${data.minimumAttendance}%` }} />
          </ChartCard>
          <ChartCard
            title="Marks by type"
            empty="No attendance in this period"
            columns={[{ label: "Mark" }, { label: "Marks", numeric: true }]}
            rows={data.attendance.total ? attendanceParts(data.attendance).map(({ label, value }) => [label, number(value)]) : []}
          >
            <Shares name="Marks by type" parts={attendanceParts(data.attendance)} />
          </ChartCard>
          <ChartCard
            title="Attendance by subject"
            note="Lowest first"
            empty="No attendance in this period"
            columns={[{ label: "Subject" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
            rows={data.attendance.bySubject.map(({ code, name, total, rate }) => [`${code} ${name}`, number(total), `${rate}%`])}
          >
            <BarList minimum={data.minimumAttendance} items={data.attendance.bySubject.map(({ rate, total, ...subject }) => ({ ...subject, value: rate, detail: `${subject.name}: ${rate}% of ${number(total)} marks` }))} />
          </ChartCard>
          <BelowMinimum data={data} />
          <ChartCard
            title="Grades"
            note="How many results got each grade"
            empty="No results yet"
            columns={[{ label: "Grade" }, { label: "Results", numeric: true }]}
            rows={data.results.total ? data.results.grades.map(({ grade, count }) => [gradeLabel(grade), number(count)]) : []}
          >
            <ColumnChart name="Grades" bars={data.results.grades.map(({ grade, count }) => ({ label: gradeLabel(grade), value: count }))} />
          </ChartCard>
          <ChartCard
            title="Average result by subject"
            note="Highest first"
            empty="No results yet"
            columns={[{ label: "Subject" }, { label: "Results", numeric: true }, { label: "Average", numeric: true }]}
            rows={data.results.bySubject.map(({ code, name, total, average }) => [`${code} ${name}`, number(total), `${average}%`])}
          >
            <BarList items={data.results.bySubject.map(({ average, total, ...subject }) => ({ ...subject, value: average, detail: `${subject.name}: ${average}% across ${number(total)} results` }))} />
          </ChartCard>
        </View>
      )}
    </Page>
  );
}

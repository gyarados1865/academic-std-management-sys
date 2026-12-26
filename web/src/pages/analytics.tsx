import { BarList, ChartCard, ColumnChart, LineChart } from "../components/charts";
import { bucketName, trendPoints } from "../components/period";
import { BelowMinimum, Change, Stat } from "../components/stats";
import { Failed, Input, Loading, PageHeader, Select } from "../components/ui";
import { daysAgo, gradeLabel, number, percent, today } from "../lib/format";
import { useAnalytics, useOptions, useUrlState } from "../lib/hooks";

const periods: [string, string][] = [
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["180", "Last 6 months"],
  ["365", "Last 12 months"],
  ["custom", "Choose dates"],
];

export const Analytics = () => {
  const url = useUrlState();
  const period = url.get("period") || "90";
  const custom = period === "custom";
  const from = custom ? url.get("from") || daysAgo(89) : daysAgo(Number(period) - 1);
  const to = custom ? url.get("to") || today() : today();
  const departmentId = url.get("department");
  const subjectId = url.get("subject");

  const { data: options } = useOptions();
  const query = useAnalytics({ from, to, today: today(), departmentId, subjectId });
  const data = query.data;

  return (
    <>
      <PageHeader title="Analytics" note="Attendance and results across your subjects" />
      <div className="mb-6 flex flex-wrap items-end gap-3 *:max-sm:basis-full sm:*:w-52">
        <Select label="Period" value={period} onChange={(event) => url.set({ period: event.target.value, from: undefined, to: undefined })}>
          {periods.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        {custom && (
          <>
            <Input label="From" type="date" value={from} max={to} onChange={(event) => event.target.value && url.set({ from: event.target.value })} />
            <Input label="To" type="date" value={to} min={from} onChange={(event) => event.target.value && url.set({ to: event.target.value })} />
          </>
        )}
        <Select label="Department" value={departmentId} onChange={(event) => url.set({ department: event.target.value })}>
          <option value="">All departments</option>
          {options?.departments.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
        <Select label="Subject" value={subjectId} onChange={(event) => url.set({ subject: event.target.value })}>
          <option value="">All subjects</option>
          {options?.subjects.map(({ id, name, code }) => (
            <option key={id} value={id}>
              {code} {name}
            </option>
          ))}
        </Select>
      </div>

      {query.error && !data ? (
        <Failed error={query.error} retry={query.refetch} />
      ) : !data ? (
        <Loading rows={8} />
      ) : (
        <div className={`space-y-4 transition-opacity duration-150 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Stat label="Attendance" value={percent(data.attendance.rate)}>
              {data.attendance.previousRate !== null && (
                <>
                  <Change now={data.attendance.rate} before={data.attendance.previousRate} /> vs the period before
                </>
              )}
            </Stat>
            <Stat label="Marks taken" value={number(data.attendance.total)}>
              {data.attendance.total > 0 && `${number(data.attendance.late)} late`}
            </Stat>
            <Stat label="Average result" value={percent(data.results.average)}>
              {data.results.total > 0 && `${number(data.results.total)} results, all dates`}
            </Stat>
            <Stat label="Passed" value={percent(data.results.passRate)}>
              {data.results.total > 0 && "Grade D or higher"}
            </Stat>
          </div>

          <ChartCard
            title={`Attendance by ${bucketName[data.bucket]}`}
            empty="No attendance in this period"
            columns={[{ label: data.bucket === "week" ? "Week of" : data.bucket === "month" ? "Month" : "Day" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
            rows={data.attendance.trend.map(({ total, rate }, index) => [trendPoints(data)[index]!.title, number(total), `${rate}%`])}
          >
            <LineChart
              name={`Attendance by ${bucketName[data.bucket]}`}
              points={trendPoints(data)}
              unit="%"
              reference={{ value: data.minimumAttendance, label: `Minimum ${data.minimumAttendance}%` }}
            />
          </ChartCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Attendance by subject"
              note="Lowest first"
              empty="No attendance in this period"
              columns={[{ label: "Subject" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
              rows={data.attendance.bySubject.map(({ code, name, total, rate }) => [`${code} ${name}`, number(total), `${rate}%`])}
            >
              <BarList
                minimum={data.minimumAttendance}
                items={data.attendance.bySubject.map(({ rate, total, ...subject }) => ({ ...subject, value: rate, detail: `${subject.name}: ${rate}% of ${number(total)} marks` }))}
              />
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
          </div>
        </div>
      )}
    </>
  );
};

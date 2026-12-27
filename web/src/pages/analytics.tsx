import { daysAgo, gradeLabel, number, today } from "@shared/format";
import { attendanceParts, bucketName, periods, trendPoints } from "@shared/trend";
import { BarList, ChartCard, ColumnChart, LineChart, Shares } from "../components/charts";
import { BelowMinimum, Change, Stat } from "../components/stats";
import { Card, Failed, Input, Loading, PageHeader, Select } from "../components/ui";
import { useAnalytics, useOptions, useUrlState, useUser } from "../lib/hooks";

export const Analytics = () => {
  const url = useUrlState();
  const period = url.get("period") || "90";
  const custom = period === "custom";
  const from = custom ? url.get("from") || daysAgo(89) : daysAgo(Number(period) - 1);
  const to = custom ? url.get("to") || today() : today();
  const { role } = useUser();
  const semesterId = url.get("semester");
  const subjectId = url.get("subject");

  const { data: options } = useOptions();
  const query = useAnalytics({ from, to, today: today(), semesterId, subjectId });
  const data = query.data;

  return (
    <>
      <PageHeader title="Analytics" note={role === "hod" ? "Attendance and results across the department" : "Attendance and results across your subjects"} />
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
        <Select label="Semester" value={semesterId} onChange={(event) => url.set({ semester: event.target.value, subject: undefined })}>
          <option value="">All semesters</option>
          {options?.semesters.map(({ id, name, course }) => (
            <option key={id} value={id}>
              {course.code}, {name}
            </option>
          ))}
        </Select>
        <Select label="Subject" value={subjectId} onChange={(event) => url.set({ subject: event.target.value })}>
          <option value="">All subjects</option>
          {options?.subjects.filter((subject) => !semesterId || subject.semesterId === semesterId).map(({ id, name, code }) => (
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
        <div className={`space-y-3.5 transition-opacity duration-150 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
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
          </div>

          <div className="grid gap-3.5 xl:grid-cols-[minmax(0,5fr)_minmax(0,2fr)]">
            <ChartCard
              title={`Attendance by ${bucketName[data.bucket]}`}
              empty="No attendance in this period"
              columns={[
                { label: data.bucket === "week" ? "Week of" : data.bucket === "month" ? "Month" : "Day" },
                { label: "Marks", numeric: true },
                { label: "Attendance", numeric: true },
              ]}
              rows={data.attendance.trend.map(({ total, rate }, index) => [trendPoints(data)[index]!.title, number(total), `${rate}%`])}
            >
              <LineChart
                name={`Attendance by ${bucketName[data.bucket]}`}
                points={trendPoints(data)}
                unit="%"
                reference={{ value: data.minimumAttendance, label: `Minimum ${data.minimumAttendance}%` }}
              />
            </ChartCard>
            <Card>
              <h2 className="mb-4 flex min-h-9 items-center font-medium">All marks</h2>
              {data.attendance.total ? (
                <Shares name="All marks" parts={attendanceParts(data.attendance)} />
              ) : (
                <p className="py-10 text-center text-sm text-muted">No attendance in this period</p>
              )}
            </Card>
          </div>

          <div className="grid gap-3.5 lg:grid-cols-2">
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
              <BarList
                items={data.results.bySubject.map(({ average, total, ...subject }) => ({
                  ...subject,
                  value: average,
                  detail: `${subject.name}: ${average}% across ${number(total)} results`,
                }))}
              />
            </ChartCard>
          </div>
        </div>
      )}
    </>
  );
};

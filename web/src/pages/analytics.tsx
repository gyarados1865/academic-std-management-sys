import { useState } from "react";

import { daysAgo, gradeLabel, number, plural, today } from "@shared/format";
import { analyticsFilters as filters, analyticsNote, bandBars, bandNote, lowestPoint, weekdayNote, weekdayPoints } from "@shared/insights";
import { choicesFor, clearedBy, narrow } from "@shared/resources";
import { attendanceParts, bucketName, periods, trendPoints } from "@shared/trend";
import type { Analytics as Data } from "@shared/types";
import { ChartCard, ColumnChart, Columns, LineChart, Shares } from "../components/charts";
import { Compare } from "../components/compare";
import { BelowMinimum, Change, Stat, StudentList } from "../components/stats";
import { Button, Card, Failed, Input, Loading, PageHeader, Select } from "../components/ui";
import { useAnalytics, useOptions, useUrlState, useUser } from "../lib/hooks";

const keyOf = new Map(filters.map(({ name, key }) => [name, key]));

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
  return (
    <>
      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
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
      </div>

      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,5fr)_minmax(0,2fr)]">
        <ChartCard
          title={`Attendance by ${bucketName[data.bucket]}`}
          empty="No attendance in this period"
          columns={[
            { label: data.bucket === "week" ? "Week of" : data.bucket === "month" ? "Month" : "Day" },
            { label: "Marks", numeric: true },
            { label: "Late", numeric: true },
            { label: "Absent", numeric: true },
            { label: "Attendance", numeric: true },
          ]}
          rows={attendance.trend.map(({ total, late, absent, rate }, index) => [points[index]!.title, number(total), number(late), number(absent), `${rate}%`])}
        >
          <LineChart
            name={`Attendance by ${bucketName[data.bucket]}`}
            points={points}
            unit="%"
            reference={minimumAttendance === null ? undefined : { value: minimumAttendance, label: `Minimum ${minimumAttendance}%` }}
          />
        </ChartCard>
        <Card>
          <h2 className="mb-4 flex min-h-9 items-center font-medium">All marks</h2>
          {attendance.total ? <Shares name="All marks" parts={attendanceParts(attendance)} /> : <p className="py-10 text-center text-sm text-muted">No attendance in this period</p>}
          {attendance.total > 0 && (
            <dl className="mt-4">
              {[
                ["Students", data.counts.students],
                ["Subjects", data.counts.classes],
                ["Teachers", data.counts.teachers],
              ].map(([label, count]) => (
                <div key={label} className="flex border-b border-rule py-2.5 text-sm last:border-0 last:pb-0">
                  <dt className="mr-auto text-text-2">{label}</dt>
                  <dd className="tnum font-medium">{number(count as number)}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
      </div>

      <Compare data={data} />

      <div className="grid gap-3.5 lg:grid-cols-2">
        <Weekdays data={data} />
        <ChartCard
          title="Students by attendance"
          note={bandNote(data)}
          empty="No attendance in this period"
          columns={[{ label: "Classes attended" }, { label: "Students", numeric: true }, { label: "Average result", numeric: true }]}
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
        <StudentList
          title="Best results"
          note="By average, all dates"
          students={results.top}
          empty="No results yet"
          figure={({ average, total }) => ({ value: `${average}%`, note: plural(total, "result") })}
        />
      </div>
    </>
  );
};

export const Analytics = () => {
  const url = useUrlState();
  const { role } = useUser();
  const period = url.get("period") || "90";
  const custom = period === "custom";
  const from = custom ? url.get("from") || daysAgo(89) : daysAgo(Number(period) - 1);
  const to = custom ? url.get("to") || today() : today();
  const chosen = Object.fromEntries(filters.map(({ key, name }) => [name, url.get(key)]));

  const { data: options } = useOptions();
  const query = useAnalytics({ from, to, today: today(), ...chosen });
  const data = query.data;
  const left = options && narrow(options, chosen);

  return (
    <>
      <PageHeader title="Analytics" note={analyticsNote[role]} />
      <div className="mb-6 flex flex-wrap items-end gap-3 *:min-w-0 *:flex-1 *:basis-40 sm:*:max-w-56">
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
        {filters.map(({ key, name, label, from: list }) => {
          // A choice of one is no choice.
          if (!options || !left || (options[list].length < 2 && !chosen[name])) return null;
          return (
            <Select
              key={key}
              label={label}
              value={chosen[name]}
              onChange={(event) => url.set({ [key]: event.target.value, ...Object.fromEntries(clearedBy(name).map((below) => [keyOf.get(below)!, undefined])) })}
            >
              <option value="">All {list}</option>
              {choicesFor({ from: list }, left).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </Select>
          );
        })}
        {Object.values(chosen).some(Boolean) && (
          <Button variant="quiet" className="flex-none! basis-auto!" onClick={() => url.set(Object.fromEntries(filters.map(({ key }) => [key, undefined])))}>
            Clear filters
          </Button>
        )}
      </div>

      {query.error && !data ? (
        <Failed error={query.error} retry={query.refetch} />
      ) : !data ? (
        <Loading rows={8} />
      ) : (
        <div className={`space-y-3.5 transition-opacity duration-150 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          <Figures data={data} />
        </div>
      )}
    </>
  );
};

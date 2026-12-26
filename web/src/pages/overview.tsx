import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { daysAgo, longDay, number, percent, today } from "@shared/format";
import { isNewWorkspace, setupSteps } from "@shared/setup";
import { attendanceParts, trendPoints } from "@shared/trend";
import type { Analytics, Options } from "@shared/types";
import { ChartCard, Columns, Shares } from "../components/charts";
import { Drawing } from "../components/drawing";
import { BelowMinimum, Change, Stat } from "../components/stats";
import { Button, Card, Failed, Loading, Notice, PageHeader, buttonClass, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useAnalytics, useOptions, useSubmit } from "../lib/hooks";

const Setup = ({ options, analytics }: { options: Options; analytics: Analytics }) => {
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
      <PageHeader title="Set up your workspace" note="Six short steps, then you can mark your first register." />
      <div className="grid items-center gap-x-10 xl:grid-cols-[minmax(0,720px)_minmax(0,1fr)]">
        <Card className="p-0!">
          <ol>
            {steps.map(({ resource, label, note, done }, index) => (
              <li key={resource} className="flex min-h-16 items-center border-b border-rule last:border-0">
                <span className="margin-rule grid w-14 shrink-0 place-items-center self-stretch font-mono text-[13px] text-muted">
                  {done ? <Check size={18} strokeWidth={2} className="text-present" aria-label="Done" /> : index + 1}
                </span>
                <span className="min-w-0 flex-1 px-4 py-3">
                  <span className={`block ${done ? "text-muted" : ""}`}>{label}</span>
                  <span className="block text-[13px] leading-5 text-muted">{note}</span>
                </span>
                <Link to={`/${resource}`} className={`${buttonClass(index === current ? "primary" : "quiet")} mr-4`}>
                  {done ? "Open" : "Start"}
                </Link>
              </li>
            ))}
          </ol>
        </Card>
        <Drawing name="register" className="mx-auto w-full max-w-76 max-xl:hidden" />
      </div>
      {options.departments.length === 0 && (
        <div className="mt-6 flex max-w-180 flex-wrap items-center gap-4">
          <p className="mr-auto text-sm text-text-2">Just looking around? Fill the workspace with an example term.</p>
          <Button variant="secondary" busy={busy} onClick={() => submit()}>
            {busy ? "Adding" : "Add sample data"}
          </Button>
          {message && <Notice>{message}</Notice>}
        </div>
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
          <p className="mb-1 text-sm text-text-2" aria-live="polite">
            <span className="text-text">{week.title}</span>: {week.value}% of {week.detail}
            {before && (
              <>
                . <Change now={week.value} before={before.value} /> vs the week before
              </>
            )}
          </p>
          <Columns name="Attendance by week" points={points} selected={selected} onSelect={setChosen} minimum={data.minimumAttendance} />
        </>
      )}
    </ChartCard>
  );
};

/** The classes still waiting for today's register. There is no timetable, so every class with students counts. */
const NotMarked = ({ classes }: { classes: Analytics["classes"] }) => {
  const waiting = classes.filter(({ students, marked }) => marked < students);
  return (
    <Card className="flex flex-col">
      <div className="mb-3 flex min-h-9 items-center gap-3">
        <h2 className="mr-auto font-medium">{waiting.length ? "Not marked today" : "Today"}</h2>
        {waiting.length > 0 && (
          <span className="tnum text-[13px] text-muted">
            {waiting.length} of {classes.length}
          </span>
        )}
      </div>
      {waiting.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center text-sm text-muted">
          <Drawing name="calendar" className="mb-4 w-44" />
          Every register is marked today
        </div>
      ) : (
        <ul className="-mx-2 max-h-80 overflow-y-auto">
          {waiting.map(({ id, code, name, students, marked }) => (
            <li key={id}>
              <Link to={`/attendance?subject=${id}`} className="group flex min-h-14 items-center gap-3 rounded-xl px-2 py-1.5 transition-colors duration-150 hover:bg-raised">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{name}</span>
                  <span className="tnum block truncate text-[13px] leading-5 text-muted">
                    <span className="font-mono text-[12px]">{code}</span>, {marked ? `${marked} of ${students} marked` : `${students} ${students === 1 ? "student" : "students"}`}
                  </span>
                </span>
                <span className="flex items-center gap-1 text-sm text-accent-text">
                  Mark
                  <ArrowRight size={16} strokeWidth={1.5} className="transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

export const Overview = () => {
  const analytics = useAnalytics({ from: daysAgo(83), to: today(), today: today() });
  const options = useOptions();

  if (analytics.isPending || options.isPending) return <Loading rows={8} />;
  if (analytics.error) return <Failed error={analytics.error} retry={analytics.refetch} />;
  if (options.error) return <Failed error={options.error} retry={options.refetch} />;

  const data = analytics.data;
  const { attendance, results, counts, classes } = data;
  if (isNewWorkspace(data)) return <Setup options={options.data} analytics={data} />;

  return (
    <>
      <PageHeader title={longDay(today())} note="Attendance covers the last 12 weeks">
        <Link to="/results" className={buttonClass("secondary")}>
          Enter marks
        </Link>
        <Link to="/attendance" className={buttonClass()}>
          Mark attendance
        </Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 max-sm:gap-3 xl:grid-cols-4">
        <Stat label="Attendance" value={attendance.rate} unit="%">
          {attendance.previousRate !== null && (
            <>
              <Change now={attendance.rate} before={attendance.previousRate} /> vs the 12 weeks before
            </>
          )}
        </Stat>
        <Stat label="Average result" value={results.average} unit="%">
          {results.total ? `${percent(results.passRate)} passed` : "No results yet"}
        </Stat>
        <Stat label="Active students" value={counts.students}>
          in {counts.departments} {counts.departments === 1 ? "department" : "departments"}
        </Stat>
        <Stat label="Registers marked today" value={counts.markedToday}>
          of {counts.classes} {counts.classes === 1 ? "class" : "classes"}
        </Stat>
      </div>

      <div className="mt-4 grid gap-4 max-sm:mt-3 max-sm:gap-3 xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Weeks data={data} />
        <NotMarked classes={classes} />
        <BelowMinimum data={data} limit={6} />
        <Card>
          <h2 className="mb-4 flex min-h-9 items-center font-medium">Marks in the last 12 weeks</h2>
          {attendance.total ? (
            <Shares name="Marks in the last 12 weeks" parts={attendanceParts(attendance)} />
          ) : (
            <p className="py-10 text-center text-sm text-muted">No attendance yet</p>
          )}
        </Card>
      </div>
    </>
  );
};

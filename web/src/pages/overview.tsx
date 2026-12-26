import { Check } from "lucide-react";
import { Link } from "react-router";

import { ChartCard, LineChart } from "../components/charts";
import { trendPoints } from "../components/period";
import { BelowMinimum, Change, Stat } from "../components/stats";
import { Button, Card, Failed, Loading, Notice, PageHeader, buttonClass, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { daysAgo, longDay, number, percent, today } from "../lib/format";
import { useAnalytics, useOptions, useSubmit } from "../lib/hooks";
import type { Analytics, Options } from "../lib/types";

/** What a new workspace still needs before the first register can be marked. */
const Setup = ({ options, analytics }: { options: Options; analytics: Analytics }) => {
  const toast = useToast();
  const { submit, busy, message } = useSubmit(async () => {
    await api("/account/sample-data", { method: "POST" });
    await queryClient.invalidateQueries();
    toast("Sample data added. Clear it any time from your account");
  });

  const steps = [
    { to: "/departments", label: "Add a department", note: "Like Computer Science", done: options.departments.length > 0 },
    { to: "/courses", label: "Add a course", note: "A degree or programme", done: options.courses.length > 0 },
    { to: "/semesters", label: "Add a semester", note: "The one you're teaching now", done: options.semesters.length > 0 },
    { to: "/subjects", label: "Add your subjects", note: "Each gets a register and a marksheet", done: options.subjects.length > 0 },
    { to: "/students", label: "Add students", note: "The people in your classes", done: analytics.counts.students > 0 },
    { to: "/enrollments", label: "Enroll them", note: "Choose a subject, then tick the students", done: analytics.counts.classes > 0 },
  ];
  const current = steps.findIndex((step) => !step.done);

  return (
    <>
      <PageHeader title="Set up your workspace" note="Six short steps, then you can mark your first register." />
      <Card className="max-w-180 p-0!">
        <ol>
          {steps.map(({ to, label, note, done }, index) => (
            <li key={to} className="flex min-h-16 items-center border-b border-rule last:border-0">
              <span className="margin-rule grid w-14 shrink-0 place-items-center self-stretch font-mono text-[13px] text-muted">
                {done ? <Check size={18} strokeWidth={2} className="text-present" aria-label="Done" /> : index + 1}
              </span>
              <span className="min-w-0 flex-1 px-4 py-3">
                <span className={`block ${done ? "text-muted" : ""}`}>{label}</span>
                <span className="block text-[13px] leading-5 text-muted">{note}</span>
              </span>
              <Link to={to} className={`${buttonClass(index === current ? "primary" : "quiet")} mr-4`}>
                {done ? "Open" : "Start"}
              </Link>
            </li>
          ))}
        </ol>
      </Card>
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

export const Overview = () => {
  const analytics = useAnalytics({ from: daysAgo(83), to: today(), today: today() });
  const options = useOptions();

  if (analytics.isPending || options.isPending) return <Loading rows={8} />;
  if (analytics.error) return <Failed error={analytics.error} retry={analytics.refetch} />;
  if (options.error) return <Failed error={options.error} retry={options.refetch} />;

  const data = analytics.data;
  const { attendance, results, counts } = data;
  if (counts.classes === 0 && attendance.total === 0 && results.total === 0) return <Setup options={options.data} analytics={data} />;

  const points = trendPoints(data);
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
        <Stat label="Attendance" value={percent(attendance.rate)}>
          {attendance.previousRate !== null && (
            <>
              <Change now={attendance.rate} before={attendance.previousRate} /> vs the 12 weeks before
            </>
          )}
        </Stat>
        <Stat label="Average result" value={percent(results.average)}>
          {results.total ? `${percent(results.passRate)} passed` : "No results yet"}
        </Stat>
        <Stat label="Active students" value={number(counts.students)}>
          in {counts.departments} {counts.departments === 1 ? "department" : "departments"}
        </Stat>
        <Stat label="Registers marked today" value={counts.markedToday}>
          of {counts.classes} {counts.classes === 1 ? "class" : "classes"}
        </Stat>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <ChartCard
          title="Attendance by week"
          empty="Mark a register to start the chart"
          columns={[{ label: "Week of" }, { label: "Marks", numeric: true }, { label: "Attendance", numeric: true }]}
          rows={attendance.trend.map(({ total, rate }, index) => [points[index]!.label, number(total), `${rate}%`])}
        >
          <LineChart name="Attendance by week" points={points} unit="%" reference={{ value: data.minimumAttendance, label: `Minimum ${data.minimumAttendance}%` }} />
        </ChartCard>
        <BelowMinimum data={data} limit={6} />
      </div>
    </>
  );
};

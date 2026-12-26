import { CalendarCheck, CalendarDays, ChartLine, Check, NotebookPen, Plus, UserCheck, UserPlus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { daysAgo, longDay, number, percent, today } from "@shared/format";
import { isNewWorkspace, setupSteps } from "@shared/setup";
import { attendanceParts, trendPoints } from "@shared/trend";
import type { Analytics, Options } from "@shared/types";
import { Board, CardHead, Line } from "../components/board";
import { ChartCard, Columns, Shares } from "../components/charts";
import { Drawing } from "../components/drawing";
import { Hero, HeroChange } from "../components/hero";
import { BelowMinimum, Change } from "../components/stats";
import { Tile, WideTile } from "../components/tile";
import { Button, Card, Failed, Loading, Notice, PageHeader, buttonClass, useTitle, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useAnalytics, useOptions, useRequests, useSubmit } from "../lib/hooks";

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
              <li key={resource} className="flex min-h-18 items-center border-b border-rule px-5.5 last:border-0">
                <span className="tnum mr-4 grid size-10.5 shrink-0 place-items-center rounded-full bg-raised font-medium">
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

const plural = (count: number, one: string, many = `${one}s`) => `${number(count)} ${count === 1 ? one : many}`;

/** What is left for today. There is no timetable, so every class with students counts. */
const Today = ({ data }: { data: Analytics }) => {
  const { classes, results } = data;
  const waiting = classes.filter(({ students, marked }) => marked < students);
  const [next] = waiting;
  return (
    <Card>
      <CardHead title="Today" note={longDay(today())}>
        <Link to="/students?add=1" aria-label="Add a student" title="Add a student" className="hot-fill grid size-10.5 place-items-center rounded-full text-white transition-[filter] duration-150 hover:brightness-110">
          <Plus size={20} strokeWidth={1.75} aria-hidden />
        </Link>
      </CardHead>
      <div className="grid grid-cols-2 gap-3">
        <Tile to="/attendance" tone="violet" icon={UserCheck} title="Mark a class">
          {waiting.length ? `${plural(waiting.length, "register")} left` : "All done today"}
        </Tile>
        <Tile to="/results" tone="peach" icon={NotebookPen} title="Enter marks">
          {results.total ? `${percent(results.average)} average` : "No results yet"}
        </Tile>
      </div>
      <div className="mt-3">
        {next ? (
          <WideTile to={`/attendance?subject=${next.id}`} tone="lime" icon={CalendarDays} title={next.name}>
            {next.code}, {next.marked ? `${next.marked} of ${next.students} marked` : `${plural(next.students, "student")}, not marked yet`}
          </WideTile>
        ) : (
          <WideTile tone="lime" icon={CalendarCheck} title="Every register is marked">
            Nothing left for today
          </WideTile>
        )}
      </div>
    </Card>
  );
};

/** Every class with its attendance. The ones still waiting for today's register come first. */
const Classes = ({ data }: { data: Analytics }) => {
  const rates = new Map(data.attendance.bySubject.map(({ id, rate }) => [id, rate]));
  const done = ({ students, marked }: Analytics["classes"][number]) => marked >= students;
  const rows = [...data.classes].sort((a, b) => Number(done(a)) - Number(done(b)));
  return (
    <Card>
      <CardHead title="Classes" note={`${plural(data.counts.students, "active student")} in ${plural(data.counts.departments, "department")}`} />
      <ul className="max-h-100 overflow-x-clip overflow-y-auto">
        {rows.map((row) => {
          const rate = rates.get(row.id);
          return (
            <Line
              key={row.id}
              to={`/attendance?subject=${row.id}`}
              icon={done(row) ? Check : UserCheck}
              title={row.name}
              note={`${row.code}, ${done(row) ? "marked today" : row.marked ? `${row.marked} of ${row.students} marked` : "not marked today"}`}
              value={rate === undefined ? "–" : `${rate}%`}
              valueNote={plural(row.students, "student")}
              bad={rate !== undefined && rate < data.minimumAttendance}
            />
          );
        })}
      </ul>
    </Card>
  );
};

export const Overview = () => {
  useTitle("Overview");
  const analytics = useAnalytics({ from: daysAgo(83), to: today(), today: today() });
  const options = useOptions();
  const waiting = useRequests().data?.filter(({ status }) => status === "PENDING").length;

  if (analytics.isPending || options.isPending) return <Loading rows={8} />;
  if (analytics.error) return <Failed error={analytics.error} retry={analytics.refetch} />;
  if (options.error) return <Failed error={options.error} retry={options.refetch} />;

  const data = analytics.data;
  const { attendance, results } = data;
  if (isNewWorkspace(data)) return <Setup options={options.data} analytics={data} />;
  const change = attendance.rate !== null && attendance.previousRate !== null ? Math.round((attendance.rate - attendance.previousRate) * 10) / 10 : null;

  return (
    <>
      <h1 className="sr-only">Overview</h1>
      <Board
        lead={
          <Hero
            label="Attendance"
            period="Last 12 weeks"
            value={attendance.rate}
            unit="%"
            compare={
              change === null ? (
                attendance.total ? "No earlier weeks to compare with" : "Mark a register to begin"
              ) : (
                <>
                  {change !== 0 && <HeroChange up={change > 0}>{Math.abs(change)} points</HeroChange>}
                  {change === 0 ? "Same as the 12 weeks before" : "vs the 12 weeks before"}
                </>
              )
            }
            points={trendPoints(data)}
            pointUnit="%"
            name="Attendance by week"
            links={[
              { to: "/attendance", label: "Register", icon: UserCheck },
              { to: "/results", label: "Marks", icon: NotebookPen },
              { to: "/requests", label: "Requests", icon: UserPlus, count: waiting },
              { to: "/analytics", label: "Analytics", icon: ChartLine },
            ]}
          />
        }
        under={
          <Card>
            <CardHead title="Marks taken" note={`${number(attendance.total)} in the last 12 weeks`} />
            {attendance.total ? <Shares name="Marks in the last 12 weeks" parts={attendanceParts(attendance)} /> : <p className="py-8 text-center text-sm text-muted">No attendance yet</p>}
          </Card>
        }
        side={
          <>
            <Today data={data} />
            <Classes data={data} />
          </>
        }
      >
        <Weeks data={data} />
        <BelowMinimum data={data} limit={6} />
        {results.total > 0 && (
          <Card>
            <CardHead title="Results" note="Every subject you have entered marks for" to="/results/records" />
            <Shares
              name="Results"
              parts={[
                { label: "Passed", value: results.total - (results.grades.find(({ grade }) => grade === "F")?.count ?? 0), tone: "accent" },
                { label: "Failed", value: results.grades.find(({ grade }) => grade === "F")?.count ?? 0, tone: "absent" },
              ]}
            />
          </Card>
        )}
      </Board>
    </>
  );
};

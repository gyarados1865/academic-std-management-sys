import { CalendarCheck, CalendarDays, ChartLine, Check, GraduationCap, LibraryBig, NotebookPen, Presentation, UserCheck, UserPlus } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { Link } from "react-router";

import { ownCard } from "@shared/card";
import { daysAgo, longDay, number, percent, today } from "@shared/format";
import { isNewDepartment, setupSteps } from "@shared/setup";
import { attendanceParts, trendPoints } from "@shared/trend";
import type { Analytics, Options, OwnDepartment } from "@shared/types";
import { Avatar } from "../components/avatar";
import { Board, CardHead, Line } from "../components/board";
import { ChartCard, Columns, Shares } from "../components/charts";
import { Drawing } from "../components/drawing";
import { Hero, HeroChange } from "../components/hero";
import { JoinDepartment } from "../components/join-department";
import { Banner } from "../components/portal";
import { BelowMinimum, Change } from "../components/stats";
import { Tile, WideTile } from "../components/tile";
import { Button, Card, Empty, Failed, Loading, Notice, PageHeader, buttonClass, useTitle, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useAnalytics, useDepartment, useOptions, useSubmit, useTeacherHome, useUser } from "../lib/hooks";

const Setup = ({ department }: { department: OwnDepartment }) => {
  const toast = useToast();
  const { submit, busy, message } = useSubmit(async () => {
    await api("/department/sample-data", { method: "POST" });
    await queryClient.invalidateQueries();
    toast("Sample data added. Clear it any time under Department");
  });

  const steps = setupSteps(department);
  const current = steps.findIndex((step) => !step.done);
  const empty = !department._count.courses && !department._count.teachers;

  return (
    <>
      <PageHeader title={department.name} note="Five short steps, and your teachers can start marking" />
      <div className="grid items-center gap-x-10 xl:grid-cols-[minmax(0,720px)_minmax(0,1fr)]">
        <Card className="p-0!">
          <ol>
            {steps.map(({ to, label, note, done }, index) => (
              <li key={to} className="flex min-h-18 items-center border-b border-rule px-5.5 last:border-0 max-sm:px-4">
                <span className="tnum grid size-10.5 shrink-0 place-items-center rounded-full bg-raised font-medium">
                  {done ? <Check size={18} strokeWidth={2} className="text-present" aria-label="Done" /> : index + 1}
                </span>
                <span className="min-w-0 flex-1 px-4 py-3">
                  <span className={`block ${done ? "text-muted" : ""}`}>{label}</span>
                  <span className="block text-[13px] leading-5 text-muted">{note}</span>
                </span>
                <Link to={`/${to}`} className={buttonClass(index === current ? "primary" : "quiet")}>
                  {done ? "Open" : "Start"}
                </Link>
              </li>
            ))}
          </ol>
        </Card>
        <Drawing name="school" className="mx-auto w-full max-w-76 max-xl:hidden" />
      </div>
      {empty && (
        <div className="mt-6 flex max-w-180 flex-wrap items-center gap-4">
          <p className="mr-auto text-sm text-text-2">Just looking around? Fill the department with an example term.</p>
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
      note={`The dashed line is the ${data.minimumAttendance}% minimum`}
      empty="The first register starts the chart"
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

const isMarked = ({ students, marked }: Analytics["classes"][number]) => marked >= students;

/** What is left for today. There is no timetable, so every class with students counts. */
const Today = ({ data }: { data: Analytics }) => {
  const { classes, results } = data;
  const waiting = classes.filter((row) => !isMarked(row));
  const [next] = waiting;
  return (
    <Card>
      <CardHead title="Today" note={longDay(today())} />
      <div className="grid grid-cols-2 gap-3">
        <Tile to="/attendance" tone="violet" icon={UserCheck} title="Mark a class">
          {waiting.length ? `${plural(waiting.length, "register")} left` : classes.length ? "All done today" : "Nobody to mark yet"}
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
          <WideTile tone="lime" icon={CalendarCheck} title={classes.length ? "Every register is marked" : "No students yet"}>
            {classes.length ? "Nothing left for today" : "They come with the semester of your subjects"}
          </WideTile>
        )}
      </div>
    </Card>
  );
};

/** The same corner for a head of department: who is waiting, and what still needs a teacher. */
const Desk = ({ data, department, options }: { data: Analytics; department: OwnDepartment; options: Options }) => {
  const requests = department._count.joinRequests;
  const open = options.subjects.filter(({ teacherId, semesterId }) => !teacherId && options.semesters.find(({ id }) => id === semesterId)?.status !== "COMPLETED").length;
  const { classes, markedToday } = data.counts;
  return (
    <Card>
      <CardHead title="Your desk" note={longDay(today())} />
      <div className="grid grid-cols-2 gap-3">
        <Tile to="/requests" tone="violet" icon={UserPlus} title={requests ? `${number(requests)} waiting` : "No requests"}>
          {requests ? "Asking to be let in" : "Nobody is waiting"}
        </Tile>
        <Tile to="/subjects" tone="peach" icon={Presentation} title={open ? `${number(open)} without a teacher` : "All taught"}>
          {open ? `${open === 1 ? "Subject needs" : "Subjects need"} someone` : "Every subject has a teacher"}
        </Tile>
      </div>
      <div className="mt-3">
        <WideTile to="/attendance" tone="lime" icon={markedToday === classes ? CalendarCheck : CalendarDays} title={`${number(markedToday)} of ${plural(classes, "register")} marked`}>
          {markedToday === classes ? "Every teacher is done for today" : "So far today"}
        </WideTile>
      </div>
    </Card>
  );
};

/** Every class with its attendance. The ones still waiting for today's register come first. */
const Classes = ({ data, note, taught }: { data: Analytics; note: string; taught?: boolean }) => {
  const rates = new Map(data.attendance.bySubject.map(({ id, rate }) => [id, rate]));
  const rows = [...data.classes].sort((a, b) => Number(isMarked(a)) - Number(isMarked(b)));
  return (
    <Card>
      <CardHead title="Classes" note={note} />
      {rows.length === 0 && <p className="py-6 text-center text-sm text-muted">Every subject with students is listed here</p>}
      <ul className="max-h-100 overflow-x-clip overflow-y-auto">
        {rows.map((row) => {
          const rate = rates.get(row.id);
          return (
            <Line
              key={row.id}
              to={`/attendance?subject=${row.id}`}
              icon={isMarked(row) ? Check : UserCheck}
              title={row.name}
              note={`${taught ? (row.teacher ?? "No teacher yet") : row.code}, ${isMarked(row) ? "marked today" : row.marked ? `${row.marked} of ${row.students} marked` : "not marked today"}`}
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

/** Attendance first, then the results, for one teacher's classes or for the whole department. */
const Figures = ({ data, links, side }: { data: Analytics; links: ComponentProps<typeof Hero>["links"]; side: ReactNode }) => {
  const { attendance, results } = data;
  const change = attendance.rate !== null && attendance.previousRate !== null ? Math.round((attendance.rate - attendance.previousRate) * 10) / 10 : null;
  const failed = results.grades.find(({ grade }) => grade === "F")?.count ?? 0;
  return (
    <Board
      lead={
        <Hero
          label="Attendance"
          period="Last 12 weeks"
          value={attendance.rate}
          unit="%"
          compare={
            change === null ? (
              attendance.total ? "No earlier weeks to compare with" : "Starts with the first register"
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
          links={links}
        />
      }
      under={
        <Card>
          <CardHead title="Marks taken" note={`${number(attendance.total)} in the last 12 weeks`} />
          {attendance.total ? <Shares name="Marks in the last 12 weeks" parts={attendanceParts(attendance)} /> : <p className="py-8 text-center text-sm text-muted">No attendance yet</p>}
        </Card>
      }
      side={side}
    >
      <Weeks data={data} />
      <BelowMinimum data={data} limit={6} />
      {results.total > 0 && (
        <Card>
          <CardHead title="Results" note="Every subject with marks so far" to="/results/records" />
          <Shares
            name="Results"
            parts={[
              { label: "Passed", value: results.total - failed, tone: "accent" },
              { label: "Failed", value: failed, tone: "absent" },
            ]}
          />
        </Card>
      )}
    </Board>
  );
};

const useTerm = () => useAnalytics({ from: daysAgo(83), to: today(), today: today() });

const HeadOverview = () => {
  const analytics = useTerm();
  const options = useOptions();
  const department = useDepartment();
  const failed = [analytics, options, department].find(({ error }) => error);
  if (failed?.error) return <Failed error={failed.error} retry={failed.refetch} />;
  if (!analytics.data || !options.data || !department.data) return <Loading rows={8} />;

  const { data } = analytics;
  if (isNewDepartment(data)) return <Setup department={department.data} />;
  const { students, teachers, joinRequests } = department.data._count;
  return (
    <>
      <h1 className="sr-only">{department.data.name}</h1>
      <Figures
        data={data}
        links={[
          { to: "/requests", label: "Requests", icon: UserPlus, count: joinRequests },
          { to: "/students", label: "Students", icon: GraduationCap },
          { to: "/subjects", label: "Subjects", icon: LibraryBig },
          { to: "/analytics", label: "Analytics", icon: ChartLine },
        ]}
        side={
          <>
            <Desk data={data} department={department.data} options={options.data} />
            <Classes data={data} taught note={`${plural(students, "student")} and ${plural(teachers, "teacher")} in ${department.data.name}`} />
          </>
        }
      />
    </>
  );
};

const TeacherOverview = () => {
  const user = useUser();
  const home = useTeacherHome();
  const analytics = useTerm();
  const options = useOptions();
  const failed = [home, analytics, options].find(({ error }) => error);
  if (failed?.error) return <Failed error={failed.error} retry={failed.refetch} />;
  if (!home.data || !analytics.data || !options.data) return <Loading rows={8} />;

  const { data } = analytics;
  const places = home.data.records.filter(({ isActive }) => isActive);
  const isTeaching = options.data.subjects.length > 0 || !isNewDepartment(data);

  if (!isTeaching)
    return (
      <div className="space-y-3.5">
        <Banner
          portal="teacher"
          lead={<Avatar person={ownCard(user, home.data.records).person} size={48} />}
          title={user.name}
          note={places.length ? places.map(({ department }) => department.name).join(", ") : "Join your department to get your subjects"}
        />
        {places.length ? (
          <Card>
            <Empty drawing="register" title="You don't have a subject yet">
              {places[0]!.department.head ?? "The head of department"} chooses who teaches what. Your registers and marksheets appear here as soon as you get a subject.
            </Empty>
          </Card>
        ) : (
          <JoinDepartment home={home.data} />
        )}
      </div>
    );

  return (
    <>
      <h1 className="sr-only">Overview</h1>
      <Figures
        data={data}
        links={[
          { to: "/attendance", label: "Register", icon: UserCheck },
          { to: "/results", label: "Marks", icon: NotebookPen },
          { to: "/students", label: "Students", icon: GraduationCap },
          { to: "/analytics", label: "Analytics", icon: ChartLine },
        ]}
        side={
          <>
            <Today data={data} />
            <Classes data={data} note={`${plural(data.counts.students, "student")} in ${places.map(({ department }) => department.name).join(" and ") || "your classes"}`} />
          </>
        }
      />
    </>
  );
};

export const Overview = () => {
  useTitle("Overview");
  return useUser().role === "hod" ? <HeadOverview /> : <TeacherOverview />;
};

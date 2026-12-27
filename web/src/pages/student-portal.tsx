import { BookOpen, CalendarCheck, IdCard, NotebookPen, School, TriangleAlert, UserCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { gradeLabel, longDay, shortDay, today, weekday } from "@shared/format";
import { ownCard } from "@shared/card";
import { allowanceLine, classLine, classToWatch, countParts, isBelow, isCurrent, rateOf, recentOf, requestPlace, scoreOf, summaryOf } from "@shared/student";
import { weeklyPoints } from "@shared/trend";
import type { StudentClass, StudentHome } from "@shared/types";
import { Avatar } from "../components/avatar";
import { Board, CardHead, Line } from "../components/board";
import { Shares } from "../components/charts";
import { Hero, HeroPill } from "../components/hero";
import { MarkHistory } from "../components/history";
import { Mark, Strip } from "../components/marks";
import { Meter } from "../components/meter";
import { Banner } from "../components/portal";
import { Stat } from "../components/stats";
import { Tile, WideTile } from "../components/tile";
import { Card, Empty, Failed, Loading, PageHeader, Select, buttonClass } from "../components/ui";
import { useOwnRequest, useStudentHome, useUrlState, useUser } from "../lib/hooks";

/** Every student page starts from the same data, and has the same three ways of not having any. */
const withHome = (Page: (props: { home: StudentHome }) => ReactNode) => () => {
  const query = useStudentHome();
  if (query.isPending) return <Loading rows={8} />;
  if (query.error) return <Failed error={query.error} retry={query.refetch} />;
  return <Page home={query.data} />;
};

const NoRecords = () => {
  const { data: request } = useOwnRequest();
  const waiting = request?.status === "PENDING";
  return (
    <Card>
      <Empty
        drawing={waiting ? "calendar" : "school"}
        title={waiting ? "Your request is on its way" : "Choose your semester to begin"}
        action={
          <Link to="/student/enroll" className={buttonClass()}>
            {waiting ? "See your request" : "Choose semester"}
          </Link>
        }
      >
        {waiting
          ? `The head of ${request.department.name} decides about ${requestPlace(request)}. Your subjects and teachers appear here as soon as they accept.`
          : "Ask to be enrolled in it, and all its subjects and teachers come along. Your attendance and marks then appear here."}
      </Empty>
    </Card>
  );
};

const ClassRow = ({ row, home, index }: { row: StudentClass; home: StudentHome; index: number }) => {
  const rate = rateOf(row.attendance);
  const below = isBelow(row);
  return (
    <li className="border-b border-rule py-4 first:pt-1 last:border-0 last:pb-0">
      <div className="flex items-center gap-4">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{row.name}</span>
          <span className="block truncate text-[13px] leading-5 text-muted">
            {classLine(row)}
          </span>
        </span>
        <span className="@max-lg:hidden">
          <Strip recent={recentOf(home.days, row.id)} />
        </span>
        {rate !== null && <Meter value={rate} tone={below ? "absent" : "present"} minimum={row.minimumAttendance} delay={index * 60} className="w-28 @max-md:hidden" />}
        <span className={`tnum w-14 text-right font-medium ${below ? "text-danger-text" : ""}`}>{rate === null ? "–" : `${rate}%`}</span>
      </div>
      <p className={`mt-1.5 text-[13px] leading-5 ${below ? "text-danger-text" : "text-text-2"}`}>{allowanceLine(row.attendance, row.minimumAttendance)}</p>
    </li>
  );
};

const Watch = ({ classes }: { classes: StudentClass[] }) => {
  const watch = classToWatch(classes);
  if (!watch) return null;
  const { row, below } = watch;
  return (
    <WideTile to={`/student/attendance?class=${row.id}`} tone={below ? "peach" : "lime"} icon={below ? TriangleAlert : CalendarCheck} title={row.name}>
      {allowanceLine(row.attendance, row.minimumAttendance)}
    </WideTile>
  );
};

export const StudentOverview = withHome(({ home }) => {
  const user = useUser();
  const { records, classes, days } = home;
  const [record] = records;
  const { counts, total, rate, average, results, current, below } = summaryOf(home);
  const now = classes.filter(isCurrent);
  const marked = classes.filter(({ result }) => result).sort((a, b) => b.result!.updatedAt.localeCompare(a.result!.updatedAt));

  const banner = (
    <Banner
      portal="student"
      lead={<Avatar person={ownCard(user, records).person} size={48} />}
      title={record?.name ?? user.name}
      note={
        record ? (
          <>
            <span className="tnum">{record.registrationNumber}</span>, {record.semester ? `${record.semester.name}, ` : ""}
            {record.department}
          </>
        ) : (
          longDay(today())
        )
      }
    />
  );
  if (!record)
    return (
      <div className="space-y-3.5">
        {banner}
        <NoRecords />
      </div>
    );

  return (
    <Board
      lead={
        <Hero
          label="Your attendance"
          period="All classes"
          value={rate}
          unit="%"
          compare={
            total ? (
              <>
                <HeroPill good={!below.length}>{below.length ? `Below in ${below.length === 1 ? below[0]!.code : `${below.length} classes`}` : "Above the minimum"}</HeroPill>
                {total} {total === 1 ? "class" : "classes"}
              </>
            ) : (
              "Nothing marked yet"
            )
          }
          points={weeklyPoints(days)}
          pointUnit="%"
          name="Your attendance by week"
          links={[
            { to: "/student/attendance", label: "Attendance", icon: UserCheck },
            { to: "/student/results", label: "Results", icon: NotebookPen },
            { to: "/student/enroll", label: "Enroll", icon: School },
            { to: "/student/card", label: "Card", icon: IdCard },
          ]}
        />
      }
      under={
        total > 0 && (
          <Card>
            <CardHead title="Your marks" note="Late still counts as attended" />
            <Shares name="Your marks" parts={countParts(counts)} />
          </Card>
        )
      }
      side={
        <>
          <Card>
            <CardHead title="This term" note={longDay(today())} />
            <div className="grid grid-cols-2 gap-3">
              <Tile to="/student/results" tone="violet" icon={NotebookPen} title={average === null ? "Results" : `${average}% average`}>
                {results ? `${results} ${results === 1 ? "subject" : "subjects"} marked` : "Nothing marked yet"}
              </Tile>
              <Tile to="/student/enroll" tone="peach" icon={BookOpen} title={record.semester?.name ?? "No semester"}>
                {current} {current === 1 ? "subject" : "subjects"} now
              </Tile>
            </div>
            <div className="mt-3 empty:hidden">
              <Watch classes={now} />
            </div>
          </Card>
          <Card>
            <CardHead title="Latest results" to="/student/results" />
            {marked.length ? (
              <ul>
                {marked.slice(0, 4).map(({ id, code, name: subject, result }) => (
                  <Line key={id} icon={NotebookPen} title={subject} note={code} value={gradeLabel(result!.grade)} valueNote={`${scoreOf(result!)}%`} bad={result!.grade === "F"} />
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-sm text-muted">No results yet</p>
            )}
          </Card>
        </>
      }
    >
      {banner}
      <Card className="@container">
        <CardHead title="Your classes" note={record.semester ? record.semester.course.name : undefined} />
        {now.length ? (
          <ul>
            {now.map((row, index) => (
              <ClassRow key={row.id} row={row} home={home} index={index} />
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-muted">You aren't enrolled in a class at the moment</p>
        )}
      </Card>
      <Card>
        <CardHead title="Last classes" to="/student/attendance" />
        {days.length ? (
          <ul>
            {days.slice(0, 6).map(({ id, date, status, subject }, index) => (
              <li key={id} className="flex h-12 items-center gap-3 border-b border-rule last:border-0">
                <span className="tnum w-20 text-[13px] text-muted">
                  {weekday(date)} {shortDay(date)}
                </span>
                <span className="mr-auto truncate">{subject}</span>
                <Mark status={status} drawn delay={200 + index * 60} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-muted">Nothing marked yet</p>
        )}
      </Card>
    </Board>
  );
});

export const StudentAttendance = withHome(({ home }) => {
  const url = useUrlState();
  const { classes, days } = home;
  const chosen = classes.find(({ id }) => id === url.get("class"));
  const shown = chosen ? days.filter(({ subjectId }) => subjectId === chosen.id) : days;
  const { counts, total, rate } = summaryOf({ ...home, classes: chosen ? [chosen] : classes });
  const withMarks = classes.filter(({ attendance }) => rateOf(attendance) !== null);

  return (
    <>
      <PageHeader title="Attendance" note={chosen ? allowanceLine(chosen.attendance, chosen.minimumAttendance) : "Late still counts as attended"}>
        {classes.length > 1 && (
          <div className="w-64 max-sm:w-full">
            <Select hideLabel label="Class" value={chosen?.id ?? ""} onChange={(event) => url.set({ class: event.target.value })}>
              <option value="">All classes</option>
              {classes.map(({ id, code, name }) => (
                <option key={id} value={id}>
                  {code} {name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </PageHeader>
      {!home.records.length ? (
        <NoRecords />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Stat label="Attendance" value={rate} unit="%" />
            <Stat label="Present" value={counts.present}>
              of {total}
            </Stat>
            <Stat label="Late" value={counts.late} />
            <Stat label="Absent" value={counts.absent} />
          </div>
          <div className="mt-4 grid grid-cols-1 items-start gap-4 max-sm:mt-3 max-sm:gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
            <Card>
              <h2 className="mb-4 font-medium">Every mark</h2>
              <MarkHistory days={shown} className="max-h-140" />
            </Card>
            <div className="space-y-3.5">
              {total > 0 && (
                <Card>
                  <h2 className="mb-4 font-medium">Share of classes</h2>
                  <Shares name="Share of classes" parts={countParts(counts)} />
                </Card>
              )}
              {!chosen && withMarks.length > 0 && (
                <Card className="@container">
                  <h2 className="mb-4 font-medium">By class</h2>
                  <ul>
                    {withMarks.map((row, index) => (
                      <ClassRow key={row.id} row={row} home={home} index={index} />
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
});

export const StudentResults = withHome(({ home }) => {
  const { average, results } = summaryOf(home);
  const marked = home.classes.filter(({ result }) => result).sort((a, b) => scoreOf(b.result!) - scoreOf(a.result!));
  const passed = marked.filter(({ result }) => result!.grade !== "F").length;
  const waiting = home.classes.filter((row) => isCurrent(row) && !row.result);

  return (
    <>
      <PageHeader title="Results" note={results ? undefined : "Marks appear here as soon as your teacher enters them"} />
      {!home.records.length ? (
        <NoRecords />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Stat label="Average" value={average} unit="%" />
            <Stat label="Passed" value={passed}>
              of {results}
            </Stat>
            <Stat label="Best" value={marked[0] ? scoreOf(marked[0].result!) : null} unit="%">
              {marked[0]?.name}
            </Stat>
            <Stat label="Not marked yet" value={waiting.length} />
          </div>
          <Card className="mt-3.5">
            <h2 className="mb-2 font-medium">By subject</h2>
            {marked.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No results yet</p>
            ) : (
              <ul>
                {marked.map(({ id, code, name, teacher, result }, index) => (
                  <li key={id} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-rule py-3.5 last:border-0 last:pb-1">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{name}</span>
                      <span className="block truncate text-[13px] leading-5 text-muted">
                        {classLine({ code, teacher })}
                      </span>
                    </span>
                    <Meter value={scoreOf(result!)} tone={result!.grade === "F" ? "absent" : "accent"} delay={index * 60} className="w-40 max-md:hidden" />
                    <span className="flex items-baseline gap-4 max-sm:gap-2">
                      <span className="tnum text-right whitespace-nowrap text-text-2">
                        {result!.marks} / {result!.totalMarks}
                      </span>
                      <span className={`w-8 text-right tnum text-lg ${result!.grade === "F" ? "text-danger-text" : ""}`}>{gradeLabel(result!.grade)}</span>
                    </span>
                    {result!.remarks && <p className="basis-full text-sm text-text-2">{result!.remarks}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {waiting.length > 0 && marked.length > 0 && <p className="mt-4 text-sm text-text-2">Still to come: {waiting.map(({ name }) => name).join(", ")}</p>}
        </>
      )}
    </>
  );
});

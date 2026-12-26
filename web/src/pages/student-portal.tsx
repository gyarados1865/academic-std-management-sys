import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link } from "react-router";

import { gradeLabel, longDay, shortDay, today, weekday } from "@shared/format";
import { ownPhotoPath } from "@shared/people";
import { genders } from "@shared/resources";
import { allowanceLine, isBelow, isCurrent, rateOf, recentOf, scoreOf, summaryOf } from "@shared/student";
import type { Id, OpenClass, StudentClass, StudentHome } from "@shared/types";
import { Avatar } from "../components/avatar";
import { Shares } from "../components/charts";
import { MarkHistory } from "../components/history";
import { Mark, Strip } from "../components/marks";
import { Meter } from "../components/meter";
import { Presence } from "../components/motion";
import { Banner } from "../components/portal";
import { Stat } from "../components/stats";
import { SearchBox } from "../components/table";
import { Button, Card, Dialog, DialogActions, DialogBody, Empty, Failed, Input, Loading, Notice, PageHeader, Select, StatusDot, buttonClass, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useStudentHome, useSubmit, useUrlState, useUser } from "../lib/hooks";

/** Every student page starts from the same data, and has the same three ways of not having any. */
const withHome = (Page: (props: { home: StudentHome }) => ReactNode) => () => {
  const query = useStudentHome();
  if (query.isPending) return <Loading rows={8} />;
  if (query.error) return <Failed error={query.error} retry={query.refetch} />;
  return <Page home={query.data} />;
};

const more =
  "inline-flex items-center gap-1 rounded text-sm text-accent-text transition-colors duration-150 hover:text-accent [&_svg]:transition-transform [&_svg]:duration-150 hover:[&_svg]:translate-x-0.5";

const NoRecords = () => {
  const { email } = useUser();
  return (
    <Card>
      <Empty
        drawing="register"
        title="No teacher has you in their records yet"
        action={
          <Link to="/student/classes" className={buttonClass()}>
            Find a class
          </Link>
        }
      >
        Your attendance and marks appear here once a teacher saves <span className="break-all text-text">{email}</span> on your record. You can also ask to join a class yourself.
      </Empty>
    </Card>
  );
};

const ClassRow = ({ row, home, index }: { row: StudentClass; home: StudentHome; index: number }) => {
  const rate = rateOf(row.attendance);
  const below = isBelow(row);
  return (
    <li className="border-b border-rule py-4 first:pt-0 last:border-0 last:pb-0">
      <div className="flex items-center gap-4">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{row.name}</span>
          <span className="block truncate text-[13px] leading-5 text-muted">
            <span className="font-mono text-[12px]">{row.code}</span>, {row.teacher}
          </span>
        </span>
        <span className="@max-lg:hidden">
          <Strip recent={recentOf(home.days, row.id)} />
        </span>
        {rate !== null && <Meter value={rate} tone={below ? "absent" : "present"} minimum={row.minimumAttendance} delay={index * 60} className="w-28 @max-md:hidden" />}
        <span className={`tnum w-14 text-right font-mono ${below ? "text-danger-text" : ""}`}>{rate === null ? "–" : `${rate}%`}</span>
      </div>
      <p className={`mt-1.5 text-[13px] leading-5 ${below ? "text-danger-text" : "text-text-2"}`}>{allowanceLine(row.attendance, row.minimumAttendance)}</p>
    </li>
  );
};

export const StudentOverview = withHome(({ home }) => {
  const { name } = useUser();
  const { records, classes, days } = home;
  const [record] = records;
  const { counts, total, rate, average, results, current, below } = summaryOf(home);
  const now = classes.filter(isCurrent);
  const marked = classes.filter(({ result }) => result).sort((a, b) => b.result!.updatedAt.localeCompare(a.result!.updatedAt));

  return (
    <>
      <Banner
        portal="student"
        lead={record && <Avatar person={record} src={ownPhotoPath(record)} size={56} />}
        title={record?.name ?? name}
        note={
          record ? (
            <>
              <span className="font-mono text-[13px]">{record.registrationNumber}</span>, {record.department}
            </>
          ) : (
            longDay(today())
          )
        }
      />
      {!record ? (
        <NoRecords />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 max-sm:gap-3 lg:grid-cols-4">
            <Stat label="Attendance" value={rate} unit="%">
              {below.length > 0 ? (
                <span className="text-danger-text">Below the minimum in {below.length === 1 ? below[0]!.code : `${below.length} classes`}</span>
              ) : total ? (
                "Above every minimum"
              ) : (
                "Nothing marked yet"
              )}
            </Stat>
            <Stat label="Classes missed" value={counts.absent}>
              of {total}, and late to {counts.late}
            </Stat>
            <Stat label="Average result" value={average} unit="%">
              {results ? `${results} ${results === 1 ? "subject" : "subjects"} marked` : "No results yet"}
            </Stat>
            <Stat label="Classes now" value={current} />
          </div>
          <div className="mt-4 grid grid-cols-1 items-start gap-4 max-sm:mt-3 max-sm:gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
            <div className="space-y-4 max-sm:space-y-3">
              <Card className="@container">
                <div className="mb-4 flex items-center">
                  <h2 className="mr-auto font-medium">Your classes</h2>
                  <Link to="/student/classes" className={more}>
                    Find a class <ArrowRight size={16} strokeWidth={1.5} aria-hidden />
                  </Link>
                </div>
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
                <div className="mb-2 flex items-center">
                  <h2 className="mr-auto font-medium">Latest results</h2>
                  <Link to="/student/results" className={more}>
                    All <ArrowRight size={16} strokeWidth={1.5} aria-hidden />
                  </Link>
                </div>
                {marked.length ? (
                  <ul>
                    {marked.slice(0, 4).map(({ id, name: subject, result }) => (
                      <li key={id} className="flex h-11 items-center gap-3 border-b border-rule last:border-0">
                        <span className="mr-auto truncate">{subject}</span>
                        <span className="tnum font-mono text-[13px] text-text-2">{scoreOf(result!)}%</span>
                        <span className={`w-7 text-right font-mono ${result!.grade === "F" ? "text-danger-text" : ""}`}>{gradeLabel(result!.grade)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-8 text-center text-sm text-muted">No results yet</p>
                )}
              </Card>
            </div>
            <Card>
              <div className="mb-2 flex items-center">
                <h2 className="mr-auto font-medium">Last classes</h2>
                <Link to="/student/attendance" className={more}>
                  All <ArrowRight size={16} strokeWidth={1.5} aria-hidden />
                </Link>
              </div>
              {days.length ? (
                <ul>
                  {days.slice(0, 6).map(({ id, date, status, subject }, index) => (
                    <li key={id} className="flex h-11 items-center gap-3 border-b border-rule last:border-0">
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
          </div>
        </>
      )}
    </>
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
          <div className="grid grid-cols-2 gap-4 max-sm:gap-3 lg:grid-cols-4">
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
            <div className="space-y-4 max-sm:space-y-3">
              {total > 0 && (
                <Card>
                  <h2 className="mb-4 font-medium">Share of classes</h2>
                  <Shares
                    name="Share of classes"
                    parts={[
                      { label: "Present", value: counts.present, tone: "present" },
                      { label: "Late", value: counts.late, tone: "late" },
                      { label: "Absent", value: counts.absent, tone: "absent" },
                    ]}
                  />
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
          <div className="grid grid-cols-2 gap-4 max-sm:gap-3 lg:grid-cols-4">
            <Stat label="Average" value={average} unit="%" />
            <Stat label="Passed" value={passed}>
              of {results}
            </Stat>
            <Stat label="Best" value={marked[0] ? scoreOf(marked[0].result!) : null} unit="%">
              {marked[0]?.name}
            </Stat>
            <Stat label="Not marked yet" value={waiting.length} />
          </div>
          <Card className="mt-4 max-sm:mt-3">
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
                        <span className="font-mono text-[12px]">{code}</span>, {teacher}
                      </span>
                    </span>
                    <Meter value={scoreOf(result!)} tone={result!.grade === "F" ? "absent" : "accent"} delay={index * 60} className="w-40 max-md:hidden" />
                    <span className="flex items-baseline gap-4 max-sm:gap-2">
                      <span className="tnum text-right font-mono text-[13px] whitespace-nowrap text-text-2">
                        {result!.marks} / {result!.totalMarks}
                      </span>
                      <span className={`w-8 text-right font-mono text-lg ${result!.grade === "F" ? "text-danger-text" : ""}`}>{gradeLabel(result!.grade)}</span>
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

const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["open-classes"] }), queryClient.invalidateQueries({ queryKey: ["student-home"] })]);

const AskDialog = ({ row, onClose }: { row: OpenClass; onClose: () => void }) => {
  const toast = useToast();
  const [registrationNumber, setRegistration] = useState("");
  const [gender, setGender] = useState("");
  const { submit, busy, fields, message } = useSubmit(async () => {
    await api("/student/requests", { method: "POST", body: { subjectId: row.id, ...(row.isNew && { registrationNumber, gender }) } });
    await refresh();
    toast("Request sent", { saved: true });
    onClose();
  });
  const known = Object.keys(fields).some((name) => name === "registrationNumber" || name === "gender");

  return (
    <Dialog title={`Join ${row.name}`} note={`${row.teacher} decides whether to add you`} onClose={onClose}>
      <form
        className="contents"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit();
        }}
      >
        <DialogBody>
          <div className="space-y-5">
            {row.isNew ? (
              <>
                <Input
                  label="Registration number"
                  value={registrationNumber}
                  onChange={(event) => setRegistration(event.target.value)}
                  error={fields.registrationNumber}
                  hint="As it is on your student card, like FA26-BCS-014"
                  maxLength={40}
                  required
                />
                <Select label="Gender" value={gender} onChange={(event) => setGender(event.target.value)} error={fields.gender} required>
                  <option value="" disabled>
                    Choose
                  </option>
                  {genders.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
                <p className="text-sm text-text-2">Your name and email address are sent along with these.</p>
              </>
            ) : (
              <p className="text-text-2">You're already in {row.teacher}'s records, so there is nothing to fill in.</p>
            )}
            {message && !known && <Notice>{message}</Notice>}
          </div>
        </DialogBody>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy}>
            Send request
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

const OpenClassRow = ({ row, onAsk }: { row: OpenClass; onAsk: () => void }) => {
  const toast = useToast();
  const { submit, busy } = useSubmit(async (id: Id) => {
    await api(`/student/requests/${id}`, { method: "DELETE" });
    await refresh();
    toast("Request withdrawn");
  });
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-rule px-5 py-3.5 last:border-0 max-sm:px-4">
      <span className="min-w-0 flex-1 basis-60">
        <span className="block truncate font-medium">{row.name}</span>
        <span className="block truncate text-[13px] leading-5 text-muted">
          <span className="font-mono text-[12px]">{row.code}</span>, {row.course}, {row.semester}
        </span>
      </span>
      <span className="min-w-0 basis-44 truncate text-text-2 max-sm:basis-full">{row.teacher}</span>
      <span className="flex min-w-40 items-center justify-end gap-2 max-sm:w-full max-sm:justify-start">
        {row.standing === "ENROLLED" ? (
          <StatusDot tone="green">You're in this class</StatusDot>
        ) : row.standing === "PENDING" ? (
          <>
            <StatusDot tone="amber">Waiting</StatusDot>
            <Button variant="quiet" busy={busy} onClick={() => submit(row.requestId!)}>
              Withdraw
            </Button>
          </>
        ) : row.standing === "DECLINED" ? (
          <StatusDot tone="red">Declined</StatusDot>
        ) : (
          <Button variant="secondary" onClick={onAsk}>
            Ask to join
          </Button>
        )}
      </span>
    </li>
  );
};

export const FindClass = () => {
  const url = useUrlState();
  const search = url.get("search");
  const [asking, setAsking] = useState<OpenClass | null>(null);
  const query = useQuery({
    queryKey: ["open-classes", search],
    queryFn: () => api<{ data: OpenClass[] }>("/student/classes", { query: { search } }).then(({ data }) => data),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title="Find a class" note="Ask to join, and the teacher adds you" />
      <div className="mb-4 flex">
        <SearchBox url={url} placeholder="Teacher, class or code" />
      </div>
      <Card className="overflow-hidden p-0!">
        {query.isPending ? (
          <div className="px-5">
            <Loading rows={5} />
          </div>
        ) : query.error && !query.data ? (
          <Failed error={query.error} retry={query.refetch} />
        ) : query.data!.length === 0 ? (
          <Empty drawing="search" title={search ? "No open class matches" : "No class is open at the moment"}>
            {search
              ? "Try the teacher's full name, or the code on your timetable."
              : "Teachers choose which classes take requests. Ask yours to open the class, or to add your email address to your record."}
          </Empty>
        ) : (
          <ul className={`transition-opacity duration-150 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {query.data!.map((row) => (
              <OpenClassRow key={row.id} row={row} onAsk={() => setAsking(row)} />
            ))}
          </ul>
        )}
      </Card>
      <Presence>{asking && <AskDialog row={asking} onClose={() => setAsking(null)} />}</Presence>
    </>
  );
};

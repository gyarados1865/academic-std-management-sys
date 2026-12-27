import type { ReactNode } from "react";
import { Link } from "react-router";

import { number, plural } from "@shared/format";
import type { Analytics } from "@shared/types";
import { PersonLine } from "./avatar";
import { Drawing } from "./drawing";
import { Strip } from "./marks";
import { Meter } from "./meter";
import { CountUp } from "./motion";
import { Card } from "./ui";

/** Counts up to a number. What comes after the decimal point stands back a little. */
export const BigNumber = ({ value, unit = "", quiet = "text-muted" }: { value: number | null; unit?: string; quiet?: string }) =>
  value === null ? (
    "–"
  ) : (
    <CountUp
      value={value}
      decimals={Number.isInteger(value) ? 0 : 1}
      format={(shown) => `${number(shown)}${unit}`}
      draw={(text) => {
        const [whole, part = ""] = text.split(/(?=[.%])(.*)/s);
        return (
          <>
            {whole}
            <span className={quiet}>{part}</span>
          </>
        );
      }}
    />
  );

/** A number, what it is, and what it compares to. */
export const Stat = ({ label, value, unit = "", children }: { label: string; value: number | null; unit?: string; children?: ReactNode }) => (
  <Card className="max-sm:p-4!">
    <p className="text-sm text-text-2">{label}</p>
    <p className="mt-3 text-[36px] leading-10 font-medium tracking-[-0.035em] max-sm:text-[30px] max-sm:leading-9">
      <BigNumber value={value} unit={unit} />
    </p>
    <p className="mt-1 min-h-5 text-[13px] leading-5 text-muted">{children}</p>
  </Card>
);

/** "+2.1 points", in green or red. */
export const Change = ({ now, before }: { now: number | null; before: number | null }) => {
  if (now === null || before === null) return null;
  const change = Math.round((now - before) * 10) / 10;
  if (change === 0) return <>No change</>;
  return (
    <span className={change > 0 ? "text-good-text" : "text-danger-text"}>
      {change > 0 ? "+" : "−"}
      {Math.abs(change)} points
    </span>
  );
};

type Someone = { id: string; name: string; registrationNumber: string; photoId: string | null };

/** Students in order, each with one figure on the right. */
export const StudentList = <T extends Someone>({ title, note, total, students, empty, figure }: { title: string; note?: string; total?: number; students: T[]; empty: string; figure: (student: T) => { value: string; note?: string; bad?: boolean } }) => (
  <Card className="flex flex-col">
    <div className="mb-3 flex min-h-9 items-center gap-3">
      <div className="mr-auto min-w-0">
        <h2 className="font-medium">{title}</h2>
        {note && <p className="text-[13px] text-muted">{note}</p>}
      </div>
      {Boolean(total) && <span className="tnum text-[13px] whitespace-nowrap text-muted">{plural(total!, "student")}</span>}
    </div>
    {students.length === 0 ? (
      <p className="flex flex-1 items-center justify-center py-12 text-center text-sm text-muted">{empty}</p>
    ) : (
      <ul className="-mx-2 max-h-86 overflow-y-auto">
        {students.map((student) => {
          const { value, note: line, bad } = figure(student);
          return (
            <li key={student.id}>
              <Link to={`/students/${student.id}`} className="flex min-h-14 items-center gap-4 rounded-xl px-2 py-1.5 transition-colors duration-150 hover:bg-raised">
                <span className="min-w-0 flex-1">
                  <PersonLine person={{ id: student.id, name: student.name, photoId: student.photoId }} size={36}>
                    <span className="block truncate">{student.name}</span>
                    <span className="block truncate text-[12px] leading-4 text-muted">{student.registrationNumber}</span>
                  </PersonLine>
                </span>
                <span className="tnum shrink-0 text-right">
                  <span className={`block ${bad ? "text-danger-text" : ""}`}>{value}</span>
                  {line && <span className="block text-[12px] leading-4 text-muted">{line}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    )}
  </Card>
);

/** Students whose attendance is under the minimum of their department, worst first. */
export const BelowMinimum = ({ data, limit = 20, more = "/analytics" }: { data: Analytics; limit?: number; more?: string }) => {
  const { total, students } = data.attendance.belowMinimum;
  return (
    <Card className="@container flex flex-col">
      <div className="mb-3 flex min-h-9 items-center gap-3">
        <h2 className="mr-auto font-medium">{data.minimumAttendance === null ? "Below the minimum attendance" : `Below ${data.minimumAttendance}% attendance`}</h2>
        {total > 0 && (
          <span className="tnum text-[13px] text-muted">
            {total} {total === 1 ? "student" : "students"}
          </span>
        )}
      </div>
      {total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center text-sm text-muted">
          <Drawing name="graduate" className="mb-4 w-40" />
          {data.attendance.total ? "Everyone is above the minimum" : "No attendance in this period"}
        </div>
      ) : (
        <ul className="-mx-2 max-h-108 overflow-y-auto">
          {students.slice(0, limit).map(({ rate, recent, ...student }, index) => (
            <li key={student.id}>
              <Link to={`/students/${student.id}`} className="flex min-h-14 items-center gap-4 rounded-xl px-2 py-1.5 transition-colors duration-150 hover:bg-raised">
                <span className="min-w-0 flex-1">
                  <PersonLine person={student} size={36}>
                    <span className="block truncate">{student.name}</span>
                    <span className="block truncate text-[12px] leading-4 text-muted">{student.registrationNumber}</span>
                  </PersonLine>
                </span>
                <span className="@max-md:hidden">
                  <Strip recent={recent} />
                </span>
                <Meter value={rate} tone="absent" minimum={data.minimumAttendance ?? undefined} delay={index * 40} className="w-24 @max-lg:w-14" />
                <span className="tnum w-12 text-right">{rate}%</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > limit && (
        <Link to={more} className="mt-3 self-start rounded text-sm font-medium text-accent-text decoration-accent-text/40 underline-offset-4 hover:underline">
          See all {total}
        </Link>
      )}
    </Card>
  );
};

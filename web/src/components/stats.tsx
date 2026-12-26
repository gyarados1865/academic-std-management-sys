import type { ReactNode } from "react";
import { Link } from "react-router";

import { number } from "@shared/format";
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

/** Students whose attendance is under the account's own minimum, worst first. */
export const BelowMinimum = ({ data, limit = 20 }: { data: Analytics; limit?: number }) => {
  const { total, students } = data.attendance.belowMinimum;
  return (
    <Card className="@container flex flex-col">
      <div className="mb-3 flex min-h-9 items-center gap-3">
        <h2 className="mr-auto font-medium">Below {data.minimumAttendance}% attendance</h2>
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
                <Meter value={rate} tone="absent" minimum={data.minimumAttendance} delay={index * 40} className="w-24 @max-lg:w-14" />
                <span className="tnum w-12 text-right">{rate}%</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > limit && (
        <Link to="/analytics" className="mt-3 self-start rounded text-sm font-medium text-accent-text decoration-accent-text/40 underline-offset-4 hover:underline">
          See all {total}
        </Link>
      )}
    </Card>
  );
};

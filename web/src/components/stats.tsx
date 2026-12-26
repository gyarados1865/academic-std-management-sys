import type { ReactNode } from "react";
import { Link } from "react-router";

import { percent } from "@shared/format";
import type { Analytics } from "@shared/types";
import { Strip } from "./marks";
import { Card } from "./ui";

/** A number, what it is, and what it compares to. */
export const Stat = ({ label, value, children }: { label: string; value: ReactNode; children?: ReactNode }) => (
  <Card>
    <p className="text-sm text-text-2">{label}</p>
    <p className="tnum mt-2 text-[30px] leading-9 font-medium tracking-[-0.01em]">{value}</p>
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
    <Card className="flex flex-col">
      <div className="mb-3 flex min-h-9 items-center gap-3">
        <h2 className="mr-auto font-medium">Below {data.minimumAttendance}% attendance</h2>
        {total > 0 && <span className="tnum font-mono text-[13px] text-muted">{total}</span>}
      </div>
      {total === 0 ? (
        <p className="py-10 text-center text-sm text-muted">{data.attendance.total ? "Everyone is above the minimum" : "No attendance in this period"}</p>
      ) : (
        <ul className="-mx-2 max-h-96 overflow-y-auto">
          {students.slice(0, limit).map(({ id, name, rate, recent }) => (
            <li key={id}>
              <Link to={`/students/${id}`} className="flex h-11 items-center gap-3 rounded-lg px-2 transition-colors duration-150 hover:bg-raised">
                <span className="mr-auto min-w-0 truncate">{name}</span>
                <Strip recent={recent} />
                <span className="tnum w-13 text-right font-mono text-[13px]">{percent(rate)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > limit && (
        <Link to="/analytics" className="mt-3 self-start rounded text-sm text-accent-text underline decoration-accent-text/35 underline-offset-4 hover:decoration-accent-text">
          See all {total}
        </Link>
      )}
    </Card>
  );
};

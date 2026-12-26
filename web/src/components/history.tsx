import { monthOf, percent, shortDay, statusLabel } from "@shared/format";
import { groupBy } from "@shared/group";
import { attendanceRate } from "@shared/marks";
import type { AttendanceStatus, Id } from "@shared/types";
import { Mark } from "./marks";

/** Every mark of one student, month by month, the way a register shows them. */
export const MarkHistory = ({ days, className = "max-h-96" }: { days: { id: Id; date: string; status: AttendanceStatus; subject: string }[]; className?: string }) => {
  const months = groupBy(days, ({ date }) => date.slice(0, 7));
  if (!days.length) return <p className="py-8 text-center text-sm text-muted">No attendance yet</p>;
  return (
    <div className={`space-y-4 overflow-y-auto ${className}`}>
      {[...months].map(([month, entries]) => (
        <div key={month} className="border-b border-rule pb-3 last:border-0">
          <p className="mb-1 flex text-[13px] text-muted">
            <span className="mr-auto">{monthOf(`${month}-01`)}</span>
            <span className="tnum">{percent(attendanceRate(entries))}</span>
          </p>
          <ul className="flex flex-wrap gap-0.5">
            {[...entries].reverse().map(({ id, date, status, subject }) => (
              <li key={id} title={`${shortDay(date)}, ${subject}: ${statusLabel[status]}`}>
                <Mark status={status} size={20} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
};

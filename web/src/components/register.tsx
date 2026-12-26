import { type KeyboardEvent, useRef } from "react";

import { dayNumber, statusLabel, weekday } from "@shared/format";
import { type Marks, STATUSES, rateWith } from "@shared/marks";
import type { AttendanceStatus, RegisterStudent } from "@shared/types";
import { PersonLine } from "./avatar";
import { Mark } from "./marks";

const next: Record<AttendanceStatus, AttendanceStatus> = { PRESENT: "ABSENT", ABSENT: "LATE", LATE: "PRESENT" };
const columnDelay = (column: number, row: number) => 150 + column * 110 + row * 22;
const keys: Record<string, AttendanceStatus> = { p: "PRESENT", a: "ABSENT", l: "LATE" };

/**
 * The register itself: names on the left of the red margin, a column for each class,
 * and today's column open for marking. On phones the past classes give way to large buttons.
 */
export const RegisterGrid = ({
  days,
  date,
  students,
  marks,
  minimum,
  onMark,
  drawIn,
}: {
  days: string[];
  date: string;
  students: RegisterStudent[];
  marks: Marks;
  minimum: number;
  onMark: (studentId: string, status: AttendanceStatus) => void;
  /** Fill in every mark when the grid appears, a column at a time. */
  drawIn?: boolean;
}) => {
  const grid = useRef<HTMLTableElement>(null);
  const touched = useRef(new Set<string>());

  const mark = (id: string, status: AttendanceStatus) => {
    touched.current.add(id);
    onMark(id, status);
  };

  const onKeyDown = (event: KeyboardEvent, row: number) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const status = keys[event.key.toLowerCase()];
    const step = event.key === "ArrowUp" ? -1 : status || event.key === "ArrowDown" ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    if (status) mark(students[row]!.id, status);
    grid.current?.querySelector<HTMLButtonElement>(`[data-row="${row + step}"]`)?.focus();
  };

  // Seven classes fit beside the names on a small laptop, twelve on a wide screen.
  const columnClass = (index: number) => (index < days.length - 7 ? "max-xl:hidden" : "max-md:hidden");
  const pastDays = days.slice(0, -1);

  return (
    <table ref={grid} className="w-full border-collapse">
      <caption className="sr-only">Attendance register</caption>
      <thead>
        <tr className="border-b border-rule text-muted max-md:sr-only">
          <th scope="col" className="w-px font-normal">
            <span className="sr-only">Registration number</span>
          </th>
          <th scope="col" className="margin-rule w-[30%] font-normal">
            <span className="sr-only">Student</span>
          </th>
          {days.map((day, index) => (
            <th
              key={day}
              scope="col"
              className={`h-13 min-w-11 p-0 text-center font-mono text-[12px] leading-4 font-normal ${day === date ? "bg-accent/8 text-text" : columnClass(index)}`}
            >
              {weekday(day)}
              <br />
              {dayNumber(day)}
            </th>
          ))}
          <th scope="col" className="w-18 pr-5 pl-3 text-right text-[13px] font-normal">
            Rate
          </th>
        </tr>
      </thead>
      <tbody>
        {students.map((student, row) => {
          const status = marks[student.id];
          const rate = rateWith(student, status);
          const label = `${student.name}: ${status ? statusLabel[status] : "not marked"}`;
          const drawn = drawIn || touched.current.has(student.id);
          return (
            <tr key={student.id} className="border-b border-rule last:border-0 max-md:flex max-md:min-h-16 max-md:items-center max-md:pr-3">
              <td className="h-12 pr-3 pl-5 font-mono text-[13px] whitespace-nowrap text-muted max-md:hidden">{student.registrationNumber}</td>
              <th
                scope="row"
                className="margin-rule h-12 max-w-0 min-w-36 px-3 text-left font-normal max-md:mr-3 max-md:flex max-md:h-16 max-md:max-w-none max-md:min-w-0 max-md:flex-1 max-md:flex-col max-md:justify-center max-md:pl-4"
              >
                <PersonLine person={student} size={30}>
                  <span className="block truncate">{student.name}</span>
                  <span className="block truncate font-mono text-[12px] leading-4 text-muted md:hidden">
                    {student.registrationNumber}
                    {rate !== null && <span className={rate < minimum ? "text-danger-text" : ""}> {rate}%</span>}
                  </span>
                </PersonLine>
              </th>
              {pastDays.map((day, index) => (
                <td key={day} className={`p-0 ${columnClass(index)}`}>
                  {student.marks[day] && (
                    <span className="grid place-items-center opacity-75">
                      <Mark status={student.marks[day]} size={20} drawn={drawIn} delay={columnDelay(index, row)} />
                    </span>
                  )}
                </td>
              ))}
              <td className="p-0 md:bg-accent/8">
                <button
                  type="button"
                  data-row={row}
                  aria-label={label}
                  onClick={() => mark(student.id, status ? next[status] : "PRESENT")}
                  onKeyDown={(event) => onKeyDown(event, row)}
                  className="grid h-12 w-full place-items-center rounded-md transition-colors duration-150 hover:bg-accent/12 focus-visible:-outline-offset-2 max-md:hidden"
                >
                  {status ? (
                    <Mark key={status} status={status} drawn={drawn} delay={touched.current.has(student.id) ? 0 : columnDelay(pastDays.length, row)} />
                  ) : (
                    <i className="size-1 rounded-full bg-muted/60" />
                  )}
                </button>
                <div role="radiogroup" aria-label={student.name} className="flex gap-1 md:hidden">
                  {STATUSES.map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      role="radio"
                      aria-checked={status === choice}
                      aria-label={statusLabel[choice]}
                      onClick={() => mark(student.id, choice)}
                      className={`grid size-11 place-items-center rounded-[9px] transition-colors duration-150 ${status === choice ? "bg-raised ring-1 ring-line" : "opacity-35"}`}
                    >
                      <Mark key={String(status === choice)} status={choice} drawn={status === choice && drawn} delay={touched.current.has(student.id) ? 0 : 200 + row * 60} />
                    </button>
                  ))}
                </div>
              </td>
              <td className={`tnum pr-5 pl-3 text-right font-mono text-[13px] max-md:hidden ${rate !== null && rate < minimum ? "text-danger-text" : ""}`}>
                {rate === null ? "" : `${rate}%`}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

export const MarkKey = () => (
  <ul className="flex gap-4 text-[13px] text-text-2" aria-label="Key">
    {STATUSES.map((status) => (
      <li key={status} className="flex items-center gap-1.5">
        <Mark status={status} size={16} />
        {statusLabel[status]}
      </li>
    ))}
  </ul>
);

import type { AttendanceStatus, Id, Options, RegisterStudent } from "./types";

export type Marks = Record<Id, AttendanceStatus | undefined>;
/** The pen strokes of each mark, drawn in a 22 by 22 box. */
export const strokes: Record<AttendanceStatus, string[]> = {
  PRESENT: ["M4.5 12.2c1.6 1.2 2.9 2.7 3.9 4.6C10.6 11.5 13.5 7.5 18 4.5"],
  ABSENT: ["M5 5.5c4 3 8 7 12 11.5", "M16.8 5.2C12.5 9 8.5 13 5.2 17.2"],
  LATE: ["M7 3.8c-.5 4.4-.7 8.8-.4 13.6 3.7.4 6.9.2 9.9-.5"],
};
export const STATUSES: AttendanceStatus[] = ["PRESENT", "LATE", "ABSENT"];

const oneDecimal = (value: number) => Math.round(value * 10) / 10;

/** The percentage of classes attended. Late still counts as attended. */
export const attendanceRate = (entries: { status: AttendanceStatus }[]) =>
  entries.length ? oneDecimal((entries.filter(({ status }) => status !== "ABSENT").length / entries.length) * 100) : null;

/** Attendance so far, counting the mark being made now. */
export const rateWith = (student: RegisterStudent, mark?: AttendanceStatus) => {
  const classes = student.classes + (mark ? 1 : 0);
  const attended = student.attended + (mark && mark !== "ABSENT" ? 1 : 0);
  return classes ? Math.round((attended / classes) * 100) : null;
};

export const averageOf = (scores: number[]) => (scores.length ? oneDecimal(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null);

/** What was typed, or nothing if it isn't a number yet. */
export const parseMarks = (text: string) => (/^\d+(\.\d{1,2})?$/.test(text.trim()) ? Number(text) : null);

/** Why a typed mark can't be saved, in a few words. */
export const markProblem = (text: string, { total, saved }: { total: number | null; saved: string }) => {
  if (!text.trim()) return saved ? "Can't be empty" : "";
  const value = parseMarks(text);
  if (value === null) return "Not a number";
  return total && value > total ? `More than ${total}` : "";
};

/** The first subject of their own that has students, or any other, so the page opens on something useful. */
export const defaultSubject = (options?: Options) => {
  const busy = options?.subjects.filter(({ _count }) => _count.enrollments > 0) ?? [];
  return (busy.find(({ mine }) => mine) ?? busy[0] ?? options?.subjects[0])?.id ?? "";
};

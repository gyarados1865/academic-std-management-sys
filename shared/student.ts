import type { AttendanceStatus, ClassDay, StudentClass, StudentHome } from "./types";

export type Counts = { present: number; late: number; absent: number };

/** Late still counts as attended. */
export const rateOf = ({ present, late, absent }: Counts) => {
  const total = present + late + absent;
  return total ? Math.round(((present + late) / total) * 1000) / 10 : null;
};

export const sumCounts = (classes: { attendance: Counts }[]): Counts =>
  classes.reduce(
    (sum, { attendance }) => ({ present: sum.present + attendance.present, late: sum.late + attendance.late, absent: sum.absent + attendance.absent }),
    { present: 0, late: 0, absent: 0 }
  );

/** How many classes can still be missed, or have to be attended in a row, to end up at the minimum. */
export const allowance = ({ present, late, absent }: Counts, minimum: number) => {
  const attended = present + late;
  const total = attended + absent;
  if (!total) return null;
  if (attended * 100 >= minimum * total) return { spare: Math.floor((attended * 100) / minimum - total), needed: 0 };
  return { spare: 0, needed: minimum === 100 ? null : Math.ceil((minimum * total - attended * 100) / (100 - minimum)) };
};

const classesOf = (count: number) => `${count} ${count === 1 ? "class" : "classes"}`;

/** "You can miss 3 more classes", in one short line. */
export const allowanceLine = (counts: Counts, minimum: number) => {
  const room = allowance(counts, minimum);
  if (!room) return "No attendance yet";
  if (room.needed === null) return `Below the ${minimum}% minimum`;
  if (room.needed) return `Attend the next ${classesOf(room.needed)} to get back to ${minimum}%`;
  return room.spare ? `You can miss ${room.spare === 1 ? "1 more class" : `${room.spare} more classes`} and stay at ${minimum}%` : `Missing the next class takes you below ${minimum}%`;
};

export const isBelow = ({ attendance, minimumAttendance }: StudentClass) => {
  const rate = rateOf(attendance);
  return rate !== null && rate < minimumAttendance;
};

export const isCurrent = ({ status }: StudentClass) => status === "ENROLLED";

/** The latest twelve marks of one class, newest first. */
export const recentOf = (days: ClassDay[], subjectId: string): AttendanceStatus[] =>
  days
    .filter((day) => day.subjectId === subjectId)
    .slice(0, 12)
    .map(({ status }) => status);

export const scoreOf = ({ marks, totalMarks }: { marks: number; totalMarks: number }) => Math.round((marks / totalMarks) * 1000) / 10;

/** The same few numbers at the top of the student's pages, in both apps. */
export const summaryOf = ({ classes }: StudentHome) => {
  const counts = sumCounts(classes);
  const scores = classes.flatMap(({ result }) => (result ? [scoreOf(result)] : []));
  return {
    counts,
    total: counts.present + counts.late + counts.absent,
    rate: rateOf(counts),
    average: scores.length ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 10) / 10 : null,
    results: scores.length,
    current: classes.filter(isCurrent).length,
    below: classes.filter((row) => isCurrent(row) && isBelow(row)),
  };
};

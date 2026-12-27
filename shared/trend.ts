import { monthOf, shortDay } from "./format";
import type { Choice } from "./resources";
import { groupBy } from "./group";
import { rateOf } from "./student";
import type { Analytics, ClassDay } from "./types";

export type Point = { label: string; title: string; value: number; detail?: string };

/** Attendance over time, labelled by day, week or month depending on how long the period is. */
export const trendPoints = ({ bucket, attendance }: Analytics): Point[] =>
  attendance.trend.map(({ date, total, rate }) => ({
    label: bucket === "month" ? monthOf(date).slice(0, 3) : shortDay(date),
    title: bucket === "month" ? monthOf(date) : bucket === "week" ? `Week of ${shortDay(date)}` : shortDay(date),
    value: rate,
    detail: `${total} ${total === 1 ? "mark" : "marks"}`,
  }));

/** One student's attendance in each of the last twelve weeks that had a class, oldest first. */
export const weeklyPoints = (days: ClassDay[]): Point[] => {
  const weeks = groupBy(days, ({ date }) => {
    const monday = new Date(`${date.slice(0, 10)}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    return monday.toISOString().slice(0, 10);
  });
  return [...weeks]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([week, entries]) => {
      const count = (status: ClassDay["status"]) => entries.filter((entry) => entry.status === status).length;
      return {
        label: shortDay(week),
        title: `Week of ${shortDay(week)}`,
        value: rateOf({ present: count("PRESENT"), late: count("LATE"), absent: count("ABSENT") }) ?? 0,
        detail: `${entries.length} ${entries.length === 1 ? "class" : "classes"}`,
      };
    });
};

/** Present, late and absent as parts of all the marks taken. */
export const attendanceParts = ({ total, late, absent }: Analytics["attendance"]) =>
  [
    { label: "Present", value: total - late - absent, tone: "present" },
    { label: "Late", value: late, tone: "late" },
    { label: "Absent", value: absent, tone: "absent" },
  ] satisfies { label: string; value: number; tone: "present" | "late" | "absent" }[];

export const periodsNote = { day: "Day by day", week: "Week by week, last 12 months", month: "Month by month, last 12 months" } as const;
export const bucketName = { day: "day", week: "week", month: "month" } as const;

export const periods: Choice[] = [
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["180", "Last 6 months"],
  ["365", "Last 12 months"],
  ["custom", "Choose dates"],
];

import { monthOf, shortDay } from "./format";
import type { Choice } from "./resources";
import type { Analytics } from "./types";

export type Point = { label: string; title: string; value: number; detail?: string };

/** Attendance over time, labelled by day, week or month depending on how long the period is. */
export const trendPoints = ({ bucket, attendance }: Analytics): Point[] =>
  attendance.trend.map(({ date, total, rate }) => ({
    label: bucket === "month" ? monthOf(date).slice(0, 3) : shortDay(date),
    title: bucket === "month" ? monthOf(date) : bucket === "week" ? `Week of ${shortDay(date)}` : shortDay(date),
    value: rate,
    detail: `${total} ${total === 1 ? "mark" : "marks"}`,
  }));

export const bucketName = { day: "day", week: "week", month: "month" } as const;

export const periods: Choice[] = [
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["180", "Last 6 months"],
  ["365", "Last 12 months"],
  ["custom", "Choose dates"],
];

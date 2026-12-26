import { monthOf, shortDay } from "../lib/format";
import type { Analytics } from "../lib/types";
import type { Point } from "./charts";

/** Attendance over time, labelled by day, week or month depending on how long the period is. */
export const trendPoints = ({ bucket, attendance }: Analytics): Point[] =>
  attendance.trend.map(({ date, total, rate }) => ({
    label: bucket === "month" ? monthOf(date).slice(0, 3) : shortDay(date),
    title: bucket === "month" ? monthOf(date) : bucket === "week" ? `Week of ${shortDay(date)}` : shortDay(date),
    value: rate,
    detail: `${total} ${total === 1 ? "mark" : "marks"}`,
  }));

export const bucketName = { day: "day", week: "week", month: "month" } as const;

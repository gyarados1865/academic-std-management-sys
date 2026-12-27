import { number, plural } from "./format";
import type { Point } from "./trend";
import type { Analytics, Group, GroupKind, Options, Portal } from "./types";

/** What the analytics can be narrowed to. Each one offers what is left by the ones before it. */
export const analyticsFilters: { key: string; name: string; label: string; from: keyof Options }[] = [
  { key: "department", name: "departmentId", label: "Department", from: "departments" },
  { key: "course", name: "courseId", label: "Course", from: "courses" },
  { key: "semester", name: "semesterId", label: "Semester", from: "semesters" },
  { key: "subject", name: "subjectId", label: "Subject", from: "subjects" },
  { key: "teacher", name: "teacherId", label: "Teacher", from: "teachers" },
];
export const analyticsNote: Partial<Record<Portal, string>> = {
  admin: "Attendance and results across the school",
  hod: "Attendance and results across the department",
  teacher: "Attendance and results across your subjects",
};

/** What can be put side by side, from the largest to the smallest. */
export const groupLabels: Record<GroupKind, { many: string; one: string }> = {
  departments: { many: "Departments", one: "Department" },
  courses: { many: "Courses", one: "Course" },
  subjects: { many: "Subjects", one: "Subject" },
  teachers: { many: "Teachers", one: "Teacher" },
};
const kinds = Object.keys(groupLabels) as GroupKind[];
export const groupKinds = ({ compare }: Analytics) => kinds.filter((kind) => compare[kind]);
/** The largest thing there is more than one of. */
export const defaultKind = (data: Analytics): GroupKind => groupKinds(data).find((kind) => data.compare[kind]!.length > 1) ?? "subjects";

export type Measure = "rate" | "average" | "passRate";
export const measures: Record<Measure, { label: string; about: string }> = {
  rate: { label: "Attendance", about: "Share of classes attended in this period" },
  average: { label: "Average", about: "Average result, all dates" },
  passRate: { label: "Passed", about: "Results with grade D or higher" },
};

/** The best first, or the other way round. What has no figure yet always comes last. */
export const sortGroups = (groups: Group[], by: Measure | "students", down = true) =>
  [...groups].sort((a, b) => {
    const [first, second] = [a[by], b[by]];
    if (first === null || second === null) return first === second ? 0 : first === null ? 1 : -1;
    return (down ? second - first : first - second) || a.name.localeCompare(b.name);
  });

/** "42 students, 6 subjects" */
export const groupSize = (kind: GroupKind, { students, subjects }: Group) => (kind === "subjects" ? plural(students, "student") : `${plural(students, "student")}, ${plural(subjects, "subject")}`);

/** The page about it. */
export const groupPage = (kind: GroupKind, id: string) => (kind === "departments" ? `/admin/departments/${id}` : `/${kind}/${id}`);

const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const weekdayPoints = ({ attendance }: Analytics): Point[] =>
  attendance.weekdays.map(({ day, total, rate }) => {
    const title = dayNames[day - 1]!;
    return { label: title.slice(0, 3), title, value: rate, detail: `${number(total)} ${total === 1 ? "mark" : "marks"}` };
  });
/** The day that stands out, for the chart to open on. */
export const lowestPoint = (points: Point[]) => points.reduce((lowest, { value }, index) => (value < points[lowest]!.value ? index : lowest), 0);
export const weekdayNote = (points: Point[]) => {
  if (points.length < 2) return "Late still counts as attended";
  const values = points.map(({ value }) => value);
  const gap = Math.round((Math.max(...values) - Math.min(...values)) * 10) / 10;
  return gap < 1 ? "Every day is about the same" : `Lowest on ${points[lowestPoint(points)]!.title}s, ${gap} points under the best day`;
};

const bandLabels: Record<number, string> = { 90: "90% and up", 75: "75 to 90%", 60: "60 to 75%", 0: "Under 60%" };
export const bandBars = ({ attendance }: Analytics) => attendance.bands.map(({ from, students, average }) => ({ label: bandLabels[from] ?? `From ${from}%`, value: students, average }));
/** Whether being there shows in the marks. */
export const bandNote = (data: Analytics) => {
  const known = bandBars(data).filter((band): band is typeof band & { average: number } => band.average !== null);
  const [best, worst] = [known[0], known.at(-1)];
  if (!best || !worst || best === worst) return "How many of their classes students attend";
  return `Average result ${best.average}% in the first group, ${worst.average}% in the last`;
};

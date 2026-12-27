import type { Analytics, OwnDepartment } from "./types";

type Step = { to: "courses" | "semesters" | "teachers" | "subjects" | "requests"; label: string; note: string; done: boolean };

/** What a new department still needs before its first class. */
export const setupSteps = ({ _count }: OwnDepartment): Step[] => [
  { to: "courses", label: "Add a course", note: "A degree or programme, like BS Computer Science", done: _count.courses > 0 },
  { to: "semesters", label: "Add its semesters", note: "Students ask to be enrolled in one of these", done: _count.semesters > 0 },
  { to: "teachers", label: "Add your teachers", note: "Or wait for them to ask to join", done: _count.teachers > 0 },
  { to: "subjects", label: "Add the subjects", note: "Choose a semester and a teacher for each", done: _count.subjects > 0 },
  { to: "requests", label: "Let students in", note: "Accept a request, and they take every subject of their semester", done: _count.students > 0 },
];

export const isNewDepartment = ({ counts, attendance, results }: Analytics) => counts.classes === 0 && attendance.total === 0 && results.total === 0;

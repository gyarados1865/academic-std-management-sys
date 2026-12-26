import type { ResourceName } from "./resources";
import type { Analytics, Options } from "./types";

type Step = { resource: ResourceName; label: string; note: string; done: boolean };

/** What a new workspace still needs before the first register can be marked. */
export const setupSteps = (options: Options, { counts }: Analytics): Step[] => [
  { resource: "departments", label: "Add a department", note: "Like Computer Science", done: options.departments.length > 0 },
  { resource: "courses", label: "Add a course", note: "A degree or programme", done: options.courses.length > 0 },
  { resource: "semesters", label: "Add a semester", note: "The one you're teaching now", done: options.semesters.length > 0 },
  { resource: "subjects", label: "Add your subjects", note: "Each gets a register and a marksheet", done: options.subjects.length > 0 },
  { resource: "students", label: "Add students", note: "The people in your classes", done: counts.students > 0 },
  { resource: "enrollments", label: "Enroll them", note: "Choose a subject, then tick the students", done: counts.classes > 0 },
];

export const isNewWorkspace = ({ counts, attendance, results }: Analytics) => counts.classes === 0 && attendance.total === 0 && results.total === 0;

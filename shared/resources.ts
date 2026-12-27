import { day, gradeLabel, percent, sentence, statusLabel } from "./format";
import type { AttendanceStatus, Options, Row } from "./types";

export type Choice = [value: string, label: string];
type OptionList = keyof Options | "students";

export type FormField = {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "number" | "date" | "textarea" | "checkbox";
  choices?: Choice[];
  /** Fill the dropdown from the workspace. */
  from?: OptionList;
  optional?: boolean;
  hint?: string;
  min?: number;
  max?: number;
  initial?: string | number | boolean;
  wide?: boolean;
};

export type TableColumn = {
  label: string;
  sort?: string;
  value: (row: Row) => string | number | null | undefined;
  /** Second, quieter line in the same cell. */
  note?: (row: Row) => string | null | undefined;
  tone?: (row: Row) => "green" | "red" | "amber" | "grey";
  tnum?: boolean;
  numeric?: boolean;
  /** Left out on phones, where the first column and one more fit. */
  wide?: boolean;
};

export type ResourceConfig = {
  path: string;
  title: string;
  one: string;
  search: string;
  empty: string;
  needs?: { list: keyof Options; one: string; to: string };
  sort: string;
  order?: "asc" | "desc";
  columns: TableColumn[];
  filters?: { name: string; label: string; choices?: Choice[]; from?: OptionList }[];
  dates?: boolean;
  fields: FormField[];
  describe: (row: Row) => string;
  removes?: string;
};

const active: Choice[] = [["true", "Active"], ["false", "Inactive"]];
export const genders: Choice[] = [["FEMALE", "Female"], ["MALE", "Male"], ["OTHER", "Other"]];
const semesterStatuses: Choice[] = [["ACTIVE", "Active"], ["UPCOMING", "Upcoming"], ["COMPLETED", "Completed"]];
const enrollmentStatuses: Choice[] = [["ENROLLED", "Enrolled"], ["COMPLETED", "Completed"], ["DROPPED", "Dropped"]];
const attendanceStatuses: Choice[] = [["PRESENT", "Present"], ["LATE", "Late"], ["ABSENT", "Absent"]];
const gradeChoices: Choice[] = (["A_PLUS", "A", "B_PLUS", "B", "C_PLUS", "C", "D", "F"] as const).map((grade) => [grade, gradeLabel(grade)]);

const activeColumn: TableColumn = { label: "Status", value: (row) => (row.isActive ? "Active" : "Inactive"), tone: (row) => (row.isActive ? "green" : "grey"), wide: true };
const studentColumn: TableColumn = { label: "Student", sort: "student", value: (row) => row.student.name, note: (row) => row.student.registrationNumber };
const subjectColumn: TableColumn = { label: "Subject", sort: "subject", value: (row) => row.subject.name, note: (row) => row.subject.code, wide: true };
const recordFilters = { name: "subjectId", label: "Subject", from: "subjects" } as const;

export const resources = {
  students: {
    path: "students",
    title: "Students",
    one: "student",
    search: "Name, registration number or email",
    empty: "Add the people you teach, then enroll them in subjects",
    needs: { list: "departments", one: "department", to: "/departments" },
    sort: "name",
    order: "asc",
    columns: [
      { label: "Name", sort: "name", value: (row) => row.name, note: (row) => row.email },
      { label: "Registration", sort: "registrationNumber", value: (row) => row.registrationNumber, tnum: true },
      { label: "Department", value: (row) => row.department.name, wide: true },
      { label: "Subjects", value: (row) => row._count.enrollments, numeric: true, wide: true },
      activeColumn,
    ],
    filters: [
      { name: "departmentId", label: "Department", from: "departments" },
      { name: "gender", label: "Gender", choices: genders },
      { name: "isActive", label: "Status", choices: active },
    ],
    fields: [
      { name: "name", label: "Name" },
      { name: "registrationNumber", label: "Registration number" },
      { name: "departmentId", label: "Department", from: "departments" },
      { name: "gender", label: "Gender", choices: genders },
      { name: "email", label: "Email", type: "email", optional: true, hint: "Signing up with this address shows them their own attendance and marks" },
      { name: "phone", label: "Phone", type: "tel", optional: true },
      { name: "dateOfBirth", label: "Date of birth", type: "date", optional: true },
      { name: "address", label: "Address", type: "textarea", optional: true, wide: true },
      { name: "isActive", label: "Active student", type: "checkbox", initial: true, wide: true },
    ],
    describe: (row) => row.name,
    removes: "Their enrollments, attendance and results are deleted too.",
  },
  teachers: {
    path: "teachers",
    title: "Teachers",
    one: "teacher",
    search: "Name, employee ID or designation",
    empty: "Add teachers, then set who teaches each subject",
    needs: { list: "departments", one: "department", to: "/departments" },
    sort: "name",
    order: "asc",
    columns: [
      { label: "Name", sort: "name", value: (row) => row.name, note: (row) => row.designation ?? row.email },
      { label: "Employee ID", sort: "employeeId", value: (row) => row.employeeId, tnum: true },
      { label: "Department", value: (row) => row.department.name, wide: true },
      { label: "Subjects", value: (row) => row._count.subjects, numeric: true, wide: true },
      activeColumn,
    ],
    filters: [
      { name: "departmentId", label: "Department", from: "departments" },
      { name: "isActive", label: "Status", choices: active },
    ],
    fields: [
      { name: "name", label: "Name" },
      { name: "employeeId", label: "Employee ID" },
      { name: "departmentId", label: "Department", from: "departments" },
      { name: "designation", label: "Designation", optional: true },
      { name: "email", label: "Email", type: "email", optional: true },
      { name: "phone", label: "Phone", type: "tel", optional: true },
      { name: "qualification", label: "Qualification", optional: true },
      { name: "joiningDate", label: "Joining date", type: "date", optional: true },
      { name: "address", label: "Address", type: "textarea", optional: true, wide: true },
      { name: "isActive", label: "Currently teaching", type: "checkbox", initial: true, wide: true },
    ],
    describe: (row) => row.name,
    removes: "Their subjects stay, without a teacher.",
  },
  departments: {
    path: "departments",
    title: "Departments",
    one: "department",
    search: "Name or code",
    empty: "Departments come first. Courses, students and teachers belong to one",
    sort: "name",
    order: "asc",
    columns: [
      { label: "Name", sort: "name", value: (row) => row.name, note: (row) => row.description },
      { label: "Code", sort: "code", value: (row) => row.code, tnum: true },
      { label: "Courses", value: (row) => row._count.courses, numeric: true, wide: true },
      { label: "Students", value: (row) => row._count.students, numeric: true, wide: true },
      { label: "Teachers", value: (row) => row._count.teachers, numeric: true, wide: true },
    ],
    fields: [
      { name: "name", label: "Name" },
      { name: "code", label: "Code", hint: "Short and unique, like CS" },
      { name: "description", label: "Description", type: "textarea", optional: true, wide: true },
    ],
    describe: (row) => row.name,
  },
  courses: {
    path: "courses",
    title: "Courses",
    one: "course",
    search: "Name or code",
    empty: "A course is a degree or programme, split into semesters",
    needs: { list: "departments", one: "department", to: "/departments" },
    sort: "name",
    order: "asc",
    columns: [
      { label: "Name", sort: "name", value: (row) => row.name },
      { label: "Code", sort: "code", value: (row) => row.code, tnum: true },
      { label: "Department", value: (row) => row.department.name, wide: true },
      { label: "Years", value: (row) => row.durationYears, numeric: true, wide: true },
      { label: "Semesters", value: (row) => `${row._count.semesters} of ${row.totalSemesters}`, numeric: true, wide: true },
    ],
    filters: [{ name: "departmentId", label: "Department", from: "departments" }],
    fields: [
      { name: "name", label: "Name" },
      { name: "code", label: "Code", hint: "Short and unique, like BSCS" },
      { name: "departmentId", label: "Department", from: "departments", wide: true },
      { name: "durationYears", label: "Years", type: "number", min: 1, max: 10, initial: 4 },
      { name: "totalSemesters", label: "Semesters in total", type: "number", min: 1, max: 20, initial: 8 },
    ],
    describe: (row) => row.name,
  },
  semesters: {
    path: "semesters",
    title: "Semesters",
    one: "semester",
    search: "Semester or course",
    empty: "Add the semesters of a course, then the subjects taught in each",
    needs: { list: "courses", one: "course", to: "/courses" },
    sort: "number",
    order: "asc",
    columns: [
      { label: "Semester", sort: "name", value: (row) => row.name, note: (row) => row.course.name },
      { label: "Number", sort: "number", value: (row) => row.number, numeric: true, wide: true },
      { label: "Subjects", value: (row) => row._count.subjects, numeric: true, wide: true },
      { label: "Status", value: (row) => sentence(row.status), tone: (row) => (row.status === "ACTIVE" ? "green" : row.status === "UPCOMING" ? "amber" : "grey") },
    ],
    filters: [
      { name: "courseId", label: "Course", from: "courses" },
      { name: "status", label: "Status", choices: semesterStatuses },
    ],
    fields: [
      { name: "courseId", label: "Course", from: "courses", wide: true },
      { name: "name", label: "Name", hint: "Like Semester 1 or Fall 2026" },
      { name: "number", label: "Number", type: "number", min: 1, max: 20, initial: 1 },
      { name: "status", label: "Status", choices: semesterStatuses, initial: "ACTIVE", wide: true },
    ],
    describe: (row) => `${row.name}, ${row.course.name}`,
  },
  subjects: {
    path: "subjects",
    title: "Subjects",
    one: "subject",
    search: "Name or code",
    empty: "Each subject has its own register and marksheet",
    needs: { list: "semesters", one: "semester", to: "/semesters" },
    sort: "code",
    order: "asc",
    columns: [
      { label: "Name", sort: "name", value: (row) => row.name, note: (row) => row.teacher?.name },
      { label: "Code", sort: "code", value: (row) => row.code, tnum: true },
      { label: "Semester", value: (row) => row.semester.name, note: (row) => row.semester.course.code, wide: true },
      { label: "Credit hours", sort: "creditHours", value: (row) => row.creditHours, numeric: true, wide: true },
      { label: "Students", value: (row) => row._count.enrollments, numeric: true, wide: true },
    ],
    filters: [
      { name: "semesterId", label: "Semester", from: "semesters" },
      { name: "teacherId", label: "Teacher", from: "teachers" },
    ],
    fields: [
      { name: "name", label: "Name" },
      { name: "code", label: "Code", hint: "Short and unique, like CS-301" },
      { name: "semesterId", label: "Semester", from: "semesters" },
      { name: "teacherId", label: "Teacher", from: "teachers", optional: true },
      { name: "creditHours", label: "Credit hours", type: "number", min: 1, max: 12, initial: 3 },
      { name: "description", label: "Description", type: "textarea", optional: true, wide: true },
    ],
    describe: (row) => row.name,
    removes: "Its enrollments, attendance and results are deleted too.",
  },
  enrollments: {
    path: "enrollments",
    title: "Enrollments",
    one: "enrollment",
    search: "Student or subject",
    empty: "Enroll students in a subject to mark their attendance and enter results",
    needs: { list: "subjects", one: "subject", to: "/subjects" },
    sort: "createdAt",
    columns: [
      studentColumn,
      subjectColumn,
      { label: "Enrolled", sort: "createdAt", value: (row) => day(row.enrolledAt), wide: true },
      { label: "Status", value: (row) => sentence(row.status), tone: (row) => (row.status === "ENROLLED" ? "green" : row.status === "DROPPED" ? "red" : "grey") },
    ],
    filters: [recordFilters, { name: "status", label: "Status", choices: enrollmentStatuses }],
    fields: [{ name: "status", label: "Status", choices: enrollmentStatuses, wide: true }],
    describe: (row) => `${row.student.name} in ${row.subject.name}`,
    removes: "Attendance and results already recorded stay.",
  },
  attendances: {
    path: "attendances",
    title: "Attendance records",
    one: "attendance record",
    search: "Student or subject",
    empty: "Records appear here once you mark a register",
    needs: { list: "subjects", one: "subject", to: "/subjects" },
    sort: "date",
    columns: [
      studentColumn,
      subjectColumn,
      { label: "Date", sort: "date", value: (row) => day(row.date), wide: true },
      { label: "Status", value: (row) => statusLabel[row.status as AttendanceStatus], tone: (row) => (row.status === "PRESENT" ? "green" : row.status === "LATE" ? "amber" : "red") },
    ],
    filters: [recordFilters, { name: "status", label: "Status", choices: attendanceStatuses }],
    dates: true,
    fields: [{ name: "status", label: "Status", choices: attendanceStatuses, wide: true }],
    describe: (row) => `${row.student.name} on ${day(row.date)}`,
  },
  results: {
    path: "results",
    title: "Result records",
    one: "result",
    search: "Student or subject",
    empty: "Records appear here once you enter marks",
    needs: { list: "subjects", one: "subject", to: "/subjects" },
    sort: "createdAt",
    columns: [
      studentColumn,
      subjectColumn,
      { label: "Marks", sort: "marks", value: (row) => `${row.marks} / ${row.totalMarks}`, note: (row) => percent(Math.round((row.marks / row.totalMarks) * 1000) / 10), numeric: true, wide: true },
      { label: "Grade", sort: "grade", value: (row) => gradeLabel(row.grade), tnum: true },
      { label: "Remarks", value: (row) => row.remarks, wide: true },
    ],
    filters: [recordFilters, { name: "grade", label: "Grade", choices: gradeChoices }],
    fields: [
      { name: "marks", label: "Marks", type: "number", min: 0 },
      { name: "totalMarks", label: "Total marks", type: "number", min: 1 },
      { name: "remarks", label: "Remarks", type: "textarea", optional: true, wide: true },
    ],
    describe: (row) => `${row.student.name} in ${row.subject.name}`,
  },
} satisfies Record<string, ResourceConfig>;

export type ResourceName = keyof typeof resources;

/** A dropdown's choices, from the field itself or from the workspace. */
export const choicesFor = ({ choices, from }: { choices?: Choice[]; from?: string }, options?: Options): Choice[] => {
  if (choices) return choices;
  if (!options || !from) return [];
  if (from === "semesters") return options.semesters.map(({ id, name, course }) => [id, `${course.code}, ${name}`]);
  if (from === "subjects") return options.subjects.map(({ id, name, code }) => [id, `${code} ${name}`]);
  if (from === "teachers" || from === "departments" || from === "courses") return options[from].map(({ id, name }) => [id, name]);
  return [];
};

export type Values = Record<string, string | boolean>;

export const startingValue = (field: FormField, row: Row | null) => {
  const value = row ? row[field.name] : field.initial;
  if (field.type === "checkbox") return value !== false;
  if (value === null || value === undefined) return "";
  return field.type === "date" ? String(value).slice(0, 10) : String(value);
};

/** The request body for a form's values. */
export const formBody = ({ fields }: ResourceConfig, values: Values) =>
  Object.fromEntries(fields.map(({ name, type }) => [name, type === "number" ? Number(values[name]) : values[name]]));

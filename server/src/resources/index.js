import attendance from "./attendance.js";
import course from "./course.js";
import enrollment from "./enrollment.js";
import result from "./result.js";
import semester from "./semester.js";
import student from "./student.js";
import subject from "./subject.js";
import teacher from "./teacher.js";

/** URL path → definition. The routes, the validation and the API docs are all built from this. */
export const resources = {
  courses: course,
  semesters: semester,
  subjects: subject,
  teachers: teacher,
  students: student,
  enrollments: enrollment,
  attendances: attendance,
  results: result,
};

/** Who can open a list, and who can change what is in it. Admins can open every one, and change none. */
export const readersOf = ({ read = ["hod"] }) => [...read, "admin"];
export const writersOf = ({ write = ["hod"] }) => write;

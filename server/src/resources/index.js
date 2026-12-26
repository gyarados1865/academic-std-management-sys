import attendance from "./attendance.js";
import course from "./course.js";
import department from "./department.js";
import enrollment from "./enrollment.js";
import result from "./result.js";
import semester from "./semester.js";
import student from "./student.js";
import subject from "./subject.js";
import teacher from "./teacher.js";

/** URL path → definition. The routes, the validation and the API docs are all built from this. */
export const resources = {
  departments: department,
  courses: course,
  semesters: semester,
  subjects: subject,
  teachers: teacher,
  students: student,
  enrollments: enrollment,
  attendances: attendance,
  results: result,
};

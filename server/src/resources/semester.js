import Joi from "joi";

import { choice, id, text, whole } from "../lib/fields.js";
import { invalid } from "../lib/errors.js";
import { subjectFields, taking } from "../lib/records.js";
import { departmentOnly } from "../lib/scope.js";
import { semesterChanged } from "../services/enrollment.service.js";

const status = choice("Status", ["UPCOMING", "ACTIVE", "COMPLETED"]);

export default {
  model: "semester",
  label: "Semester",
  tag: "Semesters",
  within: departmentOnly,
  body: Joi.object({
    name: text("Semester name", { min: 2 }),
    number: whole("Semester number", 1, 20),
    status,
    openToRequests: Joi.boolean().label("Open for enrollment"),
    courseId: id("Course"),
  }),
  required: ["name", "number", "courseId"],
  search: ["name", "course.name", "course.code"],
  sort: ["name", "number", "createdAt"],
  filters: { courseId: id("Course"), status },
  include: () => ({ course: true, _count: { select: { subjects: true, students: { where: { isActive: true } } } } }),
  detail: () => ({
    course: true,
    subjects: { orderBy: { code: "asc" }, include: { teacher: subjectFields.select.teacher, _count: taking } },
    _count: { select: { students: { where: { isActive: true } } } },
  }),

  async check(semester, { departmentId }, prisma) {
    const course = await prisma.course.findFirst({ where: { id: semester.courseId, departmentId } });

    if (course && semester.number > course.totalSemesters) {
      throw invalid([
        { field: "number", message: `${course.name} has only ${course.totalSemesters} semesters` },
      ]);
    }
  },

  /** Finishing a semester finishes its subjects for everyone in them. */
  follow: (tx, semester, before) => before && semesterChanged(tx, semester, before),
};

import Joi from "joi";

import { choice, id, text, whole } from "../lib/fields.js";
import { invalid } from "../lib/errors.js";

const status = choice("Status", ["UPCOMING", "ACTIVE", "COMPLETED"]);

export default {
  model: "semester",
  label: "Semester",
  tag: "Semesters",
  body: Joi.object({
    name: text("Semester name", { min: 2 }),
    number: whole("Semester number", 1, 20),
    status,
    courseId: id("Course"),
  }),
  required: ["name", "number", "courseId"],
  search: ["name", "course.name", "course.code"],
  sort: ["name", "number", "createdAt"],
  filters: { courseId: id("Course"), status },
  include: { course: true, _count: { select: { subjects: true } } },
  detail: { course: true, subjects: { orderBy: { code: "asc" } } },

  async check(semester, ownerId, prisma) {
    const course = await prisma.course.findFirst({
      where: { id: semester.courseId, ownerId },
    });

    if (course && semester.number > course.totalSemesters) {
      throw invalid([
        { field: "number", message: `${course.name} has only ${course.totalSemesters} semesters` },
      ]);
    }
  },
};

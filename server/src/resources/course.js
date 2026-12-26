import Joi from "joi";

import { id, text, whole } from "../lib/fields.js";

export default {
  model: "course",
  label: "Course",
  tag: "Courses",
  body: Joi.object({
    name: text("Course name", { min: 2 }),
    code: text("Course code", { min: 2, max: 20 }),
    durationYears: whole("Duration in years", 1, 10),
    totalSemesters: whole("Total semesters", 1, 20),
    departmentId: id("Department"),
  }),
  required: ["name", "code", "durationYears", "totalSemesters", "departmentId"],
  search: ["name", "code"],
  sort: ["name", "code", "createdAt"],
  filters: { departmentId: id("Department") },
  include: { department: true, _count: { select: { semesters: true } } },
  detail: { department: true, semesters: { orderBy: { number: "asc" } } },
};

import Joi from "joi";

import { text, whole } from "../lib/fields.js";
import { departmentOnly } from "../lib/scope.js";

export default {
  model: "course",
  label: "Course",
  tag: "Courses",
  within: departmentOnly,
  body: Joi.object({
    name: text("Course name", { min: 2 }),
    code: text("Course code", { min: 2, max: 20 }),
    durationYears: whole("Duration in years", 1, 10),
    totalSemesters: whole("Total semesters", 1, 20),
  }),
  required: ["name", "code", "durationYears", "totalSemesters"],
  search: ["name", "code"],
  sort: ["name", "code", "createdAt"],
  include: () => ({ _count: { select: { semesters: true } } }),
  detail: () => ({ semesters: { orderBy: { number: "asc" } } }),
};

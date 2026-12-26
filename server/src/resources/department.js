import Joi from "joi";

import { optionalText, text } from "../lib/fields.js";

const counts = { _count: { select: { students: true, teachers: true, courses: true } } };

export default {
  model: "department",
  label: "Department",
  tag: "Departments",
  body: Joi.object({
    name: text("Department name", { min: 2 }),
    code: text("Department code", { min: 2, max: 20 }),
    description: optionalText("Description", 1000),
  }),
  required: ["name", "code"],
  search: ["name", "code"],
  sort: ["name", "code", "createdAt"],
  include: counts,
  detail: {
    ...counts,
    courses: { orderBy: { name: "asc" } },
  },
};

import Joi from "joi";

import { id, optionalText, text, whole } from "../lib/fields.js";

export default {
  model: "subject",
  label: "Subject",
  tag: "Subjects",
  body: Joi.object({
    name: text("Subject name", { min: 2 }),
    code: text("Subject code", { min: 2, max: 20 }),
    creditHours: whole("Credit hours", 1, 12),
    description: optionalText("Description", 1000),
    semesterId: id("Semester"),
  }),
  required: ["name", "code", "creditHours", "semesterId"],
  search: ["name", "code"],
  sort: ["name", "code", "creditHours", "createdAt"],
  filters: { semesterId: id("Semester") },
  include: { semester: { include: { course: true } }, _count: { select: { enrollments: true } } },
};

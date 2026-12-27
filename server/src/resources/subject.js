import Joi from "joi";

import { conflict } from "../lib/errors.js";
import { id, optionalText, text, whole } from "../lib/fields.js";
import { enrolled, teacherChanged } from "../lib/notify.js";
import { subjectsIn } from "../lib/scope.js";
import { subjectChanged } from "../services/enrollment.service.js";

export default {
  model: "subject",
  label: "Subject",
  tag: "Subjects",
  read: ["hod", "teacher"],
  within: subjectsIn,
  body: Joi.object({
    name: text("Subject name", { min: 2 }),
    code: text("Subject code", { min: 2, max: 20 }),
    creditHours: whole("Credit hours", 1, 12),
    description: optionalText("Description", 1000),
    semesterId: id("Semester"),
    teacherId: id("Teacher").allow(null, ""),
  }),
  required: ["name", "code", "creditHours", "semesterId"],
  search: ["name", "code"],
  sort: ["name", "code", "creditHours", "createdAt"],
  filters: { courseId: id("Course"), semesterId: id("Semester"), teacherId: id("Teacher") },
  filterWhere: { courseId: (courseId) => ({ semester: { courseId } }) },
  include: () => ({
    semester: { include: { course: true } },
    teacher: { select: { id: true, name: true } },
    _count: { select: { enrollments: { where: { status: { not: "DROPPED" } } } } },
  }),

  async check(subject, scope, prisma, before) {
    if (!before || before.semesterId === subject.semesterId) return;
    const about = { where: { subjectId: before.id }, select: { id: true } };
    if ((await prisma.attendance.findFirst(about)) || (await prisma.result.findFirst(about))) {
      throw conflict("This subject already has attendance or results, so it has to stay in its semester.", [{ field: "semesterId", message: "Stays, because it already has attendance or results" }]);
    }
  },

  /** Everyone in the semester takes it. */
  follow: (tx, subject, before) => (subject.semesterId !== before?.semesterId ? subjectChanged(tx, subject, before) : undefined),
  async afterSave(subject, before, studentIds) {
    if (studentIds?.length) await enrolled({ subjectId: subject.id, studentIds });
    if (subject.teacherId !== (before?.teacherId ?? null)) await teacherChanged(subject, before?.teacherId);
  },
};

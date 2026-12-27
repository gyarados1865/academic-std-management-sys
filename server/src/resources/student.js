import Joi from "joi";

import { choice, day, email, id, optionalPhone, optionalText, optionalUrl, text } from "../lib/fields.js";
import { semesterJoined } from "../lib/notify.js";
import { semesterFields, subjectFields, withAccount } from "../lib/records.js";
import { recordsIn, seesWhole, studentsIn, subjectsIn } from "../lib/scope.js";
import { moveStudent } from "../services/enrollment.service.js";

const gender = choice("Gender", ["MALE", "FEMALE", "OTHER"]);

export default {
  model: "student",
  label: "Student",
  tag: "Students",
  read: ["hod", "teacher"],
  within: studentsIn,
  body: Joi.object({
    name: text("Name", { min: 2 }),
    registrationNumber: text("Roll number", { max: 40 }),
    gender,
    semesterId: id("Semester").allow(null, "").description("Changing it enrolls them in the subjects of that semester"),
    email: email().allow(null, ""),
    phone: optionalPhone(),
    address: optionalText("Address", 300),
    dateOfBirth: day("Date of birth").allow(null, ""),
    profileImage: optionalUrl("Profile image"),
    isActive: Joi.boolean().label("Active"),
  }),
  noCreate: "Students join by asking to be enrolled in a semester.",
  search: ["name", "registrationNumber", "email"],
  sort: ["createdAt", "name", "registrationNumber"],
  filters: { courseId: id("Course"), semesterId: id("Semester"), subjectId: id("Subject"), teacherId: id("Teacher"), gender, isActive: Joi.boolean() },
  filterWhere: {
    courseId: (courseId) => ({ semester: { courseId } }),
    teacherId: (teacherId, scope) => ({ enrollments: { some: { status: { not: "DROPPED" }, subject: { AND: [{ teacherId }, subjectsIn(scope)] } } } }),
    subjectId: (subjectId, scope) => ({ enrollments: { some: { subjectId, status: { not: "DROPPED" }, subject: subjectsIn(scope) } } }),
  },

  /** A teacher sees who is in their classes, without a home address or a birthday. */
  omit: (scope) => (seesWhole(scope) ? {} : { address: true, dateOfBirth: true }),
  include: (scope) => ({
    semester: semesterFields,
    _count: { select: { enrollments: { where: { status: "ENROLLED", ...recordsIn(scope) } } } },
  }),
  detail: (scope) => {
    const where = recordsIn(scope);
    return {
      semester: semesterFields,
      enrollments: { where, include: { subject: subjectFields }, orderBy: { subject: { code: "asc" } } },
      attendances: { where, orderBy: { date: "desc" }, take: 400 },
      results: { where, include: { subject: subjectFields }, orderBy: { subject: { code: "asc" } } },
    };
  },

  about: withAccount,

  follow: (tx, student, before) =>
    student.semesterId !== before.semesterId || (student.isActive && !before.isActive) ? moveStudent(tx, student, before.semesterId) : undefined,
  afterSave: (student, before) => (student.semesterId && student.semesterId !== before.semesterId ? semesterJoined(student.id) : undefined),
};

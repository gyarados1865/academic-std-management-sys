import Joi from "joi";

import { choice, day, email, id, optionalPhone, optionalText, optionalUrl, text } from "../lib/fields.js";
import { semesterJoined } from "../lib/notify.js";
import { isHead, recordsIn, studentsIn, subjectsIn } from "../lib/scope.js";
import { moveStudent } from "../services/enrollment.service.js";

const gender = choice("Gender", ["MALE", "FEMALE", "OTHER"]);

const semester = { select: { id: true, name: true, number: true, status: true, course: { select: { id: true, name: true, code: true } } } };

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
  filters: { semesterId: id("Semester"), subjectId: id("Subject"), gender, isActive: Joi.boolean() },
  filterWhere: {
    subjectId: (subjectId, scope) => ({ enrollments: { some: { subjectId, status: { not: "DROPPED" }, subject: subjectsIn(scope) } } }),
  },

  /** A teacher sees who is in their classes, without a home address or a birthday. */
  omit: (scope) => (isHead(scope) ? {} : { address: true, dateOfBirth: true }),
  include: (scope) => ({
    semester,
    _count: { select: { enrollments: { where: { status: "ENROLLED", ...recordsIn(scope) } } } },
  }),
  detail: (scope) => {
    const where = recordsIn(scope);
    return {
      department: { select: { name: true, minimumAttendance: true } },
      semester,
      enrollments: { where, include: { subject: true }, orderBy: { subject: { code: "asc" } } },
      attendances: { where, orderBy: { date: "desc" }, take: 400 },
      results: { where, include: { subject: true }, orderBy: { subject: { code: "asc" } } },
    };
  },

  follow: (tx, student, before) =>
    student.semesterId !== before.semesterId || (student.isActive && !before.isActive) ? moveStudent(tx, student, before.semesterId) : undefined,
  afterSave: (student, before) => (student.semesterId && student.semesterId !== before.semesterId ? semesterJoined(student.id) : undefined),
};

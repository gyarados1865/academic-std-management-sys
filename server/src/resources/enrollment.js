import Joi from "joi";

import { choice, id } from "../lib/fields.js";
import { enrolled } from "../lib/notify.js";
import { recordInclude, recordSearch } from "../lib/records.js";

const status = choice("Status", ["ENROLLED", "DROPPED", "COMPLETED"]);

export default {
  model: "enrollment",
  label: "Enrollment",
  tag: "Enrollments",
  body: Joi.object({ studentId: id("Student"), subjectId: id("Subject"), status }),
  required: ["studentId", "subjectId"],
  search: recordSearch,
  sort: ["createdAt", "student", "subject"],
  sortPaths: { student: "student.name", subject: "subject.code" },
  filters: { studentId: id("Student"), subjectId: id("Subject"), status },
  include: recordInclude,

  afterSave: (ownerId, { studentId, subjectId, status: now }, how) =>
    how === "created" && now === "ENROLLED" ? enrolled(ownerId, { subjectId, studentIds: [studentId] }) : undefined,
};

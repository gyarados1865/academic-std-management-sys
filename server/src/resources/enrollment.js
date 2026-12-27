import Joi from "joi";

import { choice, id } from "../lib/fields.js";
import { enrolled } from "../lib/notify.js";
import { recordFilterWhere, recordFilters, recordInclude, recordSearch } from "../lib/records.js";
import { recordsIn } from "../lib/scope.js";

const status = choice("Status", ["ENROLLED", "DROPPED", "COMPLETED"]);

/**
 * A student's semester already brings its subjects. This is for the exceptions:
 * a subject taken again, or one that was dropped.
 */
export default {
  model: "enrollment",
  label: "Enrollment",
  tag: "Enrollments",
  within: recordsIn,
  body: Joi.object({ studentId: id("Student"), subjectId: id("Subject"), status }),
  required: ["studentId", "subjectId"],
  fixed: ["studentId", "subjectId"],
  search: recordSearch,
  sort: ["createdAt", "student", "subject"],
  sortPaths: { student: "student.name", subject: "subject.code" },
  filters: { ...recordFilters, status },
  filterWhere: recordFilterWhere,
  include: () => recordInclude,

  afterSave: ({ studentId, subjectId, status: now }, before) => (!before && now === "ENROLLED" ? enrolled({ subjectId, studentIds: [studentId] }) : undefined),
};

import Joi from "joi";

import { choice } from "../lib/fields.js";
import { attendanceSaved } from "../lib/notify.js";
import { recordFilterWhere, recordFilters, recordInclude, recordSearch } from "../lib/records.js";
import { recordsIn } from "../lib/scope.js";

const status = choice("Status", ["PRESENT", "ABSENT", "LATE"]);

/** Heads can look, teachers can correct. New ones come from the register. */
export default {
  model: "attendance",
  label: "Attendance record",
  tag: "Attendance",
  read: ["hod", "teacher"],
  write: ["teacher"],
  within: recordsIn,
  body: Joi.object({ status }),
  noCreate: "Mark attendance in the register.",
  search: recordSearch,
  sort: ["createdAt", "date", "student", "subject"],
  sortPaths: { student: "student.name", subject: "subject.code" },
  filters: { ...recordFilters, status },
  dateRange: "date",
  filterWhere: recordFilterWhere,
  include: () => recordInclude,

  afterSave: ({ studentId, subjectId, date, status: now }) => attendanceSaved({ subjectId, date, marks: [{ studentId, status: now }] }),
  afterRemove: ({ studentId, subjectId, date }) => attendanceSaved({ subjectId, date, marks: [{ studentId }] }),
};

import Joi from "joi";

import { choice, day, id } from "../lib/fields.js";
import { attendanceSaved } from "../lib/notify.js";
import { recordInclude, recordSearch } from "../lib/records.js";

const status = choice("Status", ["PRESENT", "ABSENT", "LATE"]);

export default {
  model: "attendance",
  label: "Attendance record",
  tag: "Attendance",
  body: Joi.object({
    studentId: id("Student"),
    subjectId: id("Subject"),
    date: day("Date"),
    status,
  }),
  required: ["studentId", "subjectId", "date", "status"],
  search: recordSearch,
  sort: ["createdAt", "date", "student", "subject"],
  sortPaths: { student: "student.name", subject: "subject.code" },
  filters: { studentId: id("Student"), subjectId: id("Subject"), status },
  dateRange: "date",
  include: recordInclude,

  afterSave: (ownerId, { studentId, subjectId, date, status }) => attendanceSaved(ownerId, { subjectId, date, marks: [{ studentId, status }] }),
  afterRemove: (ownerId, { studentId, subjectId, date }) => attendanceSaved(ownerId, { subjectId, date, marks: [{ studentId }] }),
};

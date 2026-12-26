import Joi from "joi";

import { invalid } from "../lib/errors.js";
import { choice, id, optionalText } from "../lib/fields.js";
import { GRADES, gradeFor } from "../lib/grades.js";
import { resultsSaved } from "../lib/notify.js";
import { recordInclude, recordSearch } from "../lib/records.js";

const grade = choice("Grade", GRADES);

const marks = (label, min) =>
  Joi.number()
    .min(min)
    .max(10000)
    .precision(2)
    .label(label)
    .messages({ "any.required": `${label} is required`, "number.base": `${label} must be a number` });

export default {
  model: "result",
  label: "Result",
  tag: "Results",
  body: Joi.object({
    studentId: id("Student"),
    subjectId: id("Subject"),
    marks: marks("Marks", 0),
    totalMarks: marks("Total marks", 1),
    grade: grade.description("Worked out from the marks when left out"),
    remarks: optionalText("Remarks", 500),
  }),
  required: ["studentId", "subjectId", "marks", "totalMarks"],
  search: recordSearch,
  sort: ["createdAt", "marks", "grade", "student", "subject"],
  sortPaths: { student: "student.name", subject: "subject.code" },
  filters: { studentId: id("Student"), subjectId: id("Subject"), grade },
  include: recordInclude,

  check(result) {
    if (result.marks > result.totalMarks) {
      throw invalid([{ field: "marks", message: "Marks cannot be more than the total marks" }]);
    }
  },

  /** Marks changed without a grade, so the old grade no longer applies. */
  prepare(changes, merged) {
    const marksChanged = "marks" in changes || "totalMarks" in changes;
    return marksChanged && !changes.grade
      ? { ...changes, grade: gradeFor(merged.marks, merged.totalMarks) }
      : changes;
  },

  afterSave: (ownerId, { subjectId, ...result }) => resultsSaved(ownerId, { subjectId, results: [result] }),
  afterRemove: (ownerId, { subjectId, studentId }) => resultsSaved(ownerId, { subjectId, results: [{ studentId }] }),
};

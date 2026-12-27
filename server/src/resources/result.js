import Joi from "joi";

import { invalid } from "../lib/errors.js";
import { choice, optionalText } from "../lib/fields.js";
import { GRADES, gradeFor } from "../lib/grades.js";
import { resultsSaved } from "../lib/notify.js";
import { recordFilterWhere, recordFilters, recordInclude, recordSearch } from "../lib/records.js";
import { recordsIn } from "../lib/scope.js";

const grade = choice("Grade", GRADES);

const marks = (label, min) =>
  Joi.number()
    .min(min)
    .max(10000)
    .precision(2)
    .label(label)
    .messages({ "any.required": `${label} is required`, "number.base": `${label} must be a number` });

/** Heads can look, teachers can correct. New ones come from the marksheet. */
export default {
  model: "result",
  label: "Result",
  tag: "Results",
  read: ["hod", "teacher"],
  write: ["teacher"],
  within: recordsIn,
  body: Joi.object({
    marks: marks("Marks", 0),
    totalMarks: marks("Total marks", 1),
    grade: grade.description("Worked out from the marks when left out"),
    remarks: optionalText("Remarks", 500),
  }),
  noCreate: "Enter marks in the marksheet.",
  search: recordSearch,
  sort: ["createdAt", "marks", "grade", "student", "subject"],
  sortPaths: { student: "student.name", subject: "subject.code" },
  filters: { ...recordFilters, grade },
  filterWhere: recordFilterWhere,
  include: () => recordInclude,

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

  afterSave: ({ subjectId, ...result }) => resultsSaved({ subjectId, results: [result] }),
  afterRemove: ({ subjectId, studentId }) => resultsSaved({ subjectId, results: [{ studentId }] }),
};

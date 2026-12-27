import Joi from "joi";

import { day, email, optionalPhone, optionalText, optionalUrl, text } from "../lib/fields.js";
import { semesterFields, taking, withAccount } from "../lib/records.js";
import { departmentOnly } from "../lib/scope.js";

export default {
  model: "teacher",
  label: "Teacher",
  tag: "Teachers",
  within: departmentOnly,
  body: Joi.object({
    name: text("Name", { min: 2 }),
    employeeId: text("Employee ID", { max: 40 }),
    email: email().allow(null, "").description("A teacher account with this address teaches their subjects"),
    phone: optionalPhone(),
    address: optionalText("Address", 300),
    designation: optionalText("Designation", 100),
    qualification: optionalText("Qualification", 200),
    joiningDate: day("Joining date").allow(null, ""),
    profileImage: optionalUrl("Profile image"),
    isActive: Joi.boolean().label("Active"),
  }),
  required: ["name", "employeeId"],
  search: ["name", "employeeId", "designation", "email"],
  sort: ["createdAt", "name", "employeeId"],
  filters: { isActive: Joi.boolean() },
  include: () => ({ _count: { select: { subjects: true } } }),
  detail: () => ({ subjects: { orderBy: { code: "asc" }, include: { semester: semesterFields, _count: taking } } }),
  about: withAccount,

  /** Their subjects stay, without a teacher. */
  beforeRemove: (tx, { id, departmentId }) =>
    tx.subject.updateMany({ where: { departmentId, teacherId: id }, data: { teacherId: null } }),
};

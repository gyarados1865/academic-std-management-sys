import Joi from "joi";

import { day, email, id, optionalPhone, optionalText, optionalUrl, text } from "../lib/fields.js";

export default {
  model: "teacher",
  label: "Teacher",
  tag: "Teachers",
  body: Joi.object({
    name: text("Name", { min: 2 }),
    employeeId: text("Employee ID", { max: 40 }),
    departmentId: id("Department"),
    email: email().allow(null, ""),
    phone: optionalPhone(),
    address: optionalText("Address", 300),
    designation: optionalText("Designation", 100),
    qualification: optionalText("Qualification", 200),
    joiningDate: day("Joining date").allow(null, ""),
    profileImage: optionalUrl("Profile image"),
    isActive: Joi.boolean().label("Active"),
  }),
  required: ["name", "employeeId", "departmentId"],
  search: ["name", "employeeId", "designation", "email"],
  sort: ["createdAt", "name", "employeeId"],
  filters: { departmentId: id("Department"), isActive: Joi.boolean() },
  include: { department: true, _count: { select: { subjects: true } } },
  detail: { department: true, subjects: { orderBy: { code: "asc" } } },

  /** Their subjects stay, without a teacher. */
  beforeRemove: (tx, ownerId, id) =>
    tx.subject.updateMany({ where: { ownerId, teacherId: id }, data: { teacherId: null } }),
};

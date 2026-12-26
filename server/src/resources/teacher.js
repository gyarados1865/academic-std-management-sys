import Joi from "joi";

import { day, email, id, optionalPhone, optionalText, optionalUrl, text } from "../lib/fields.js";
import { createPerson, publicUser, removePerson, updatePerson } from "../lib/people.js";

export default {
  model: "teacher",
  label: "Teacher",
  tag: "Teachers",
  body: Joi.object({
    name: text("Name", { min: 2 }),
    email: email(),
    password: text("Password", { min: 8, max: 72 }),
    employeeId: text("Employee ID", { max: 40 }),
    departmentId: id("Department"),
    phone: optionalPhone(),
    designation: optionalText("Designation", 100),
    qualification: optionalText("Qualification", 200),
    joiningDate: day("Joining date").allow(null, ""),
    profileImage: optionalUrl("Profile image"),
    isActive: Joi.boolean().label("Active"),
  }),
  required: ["name", "email", "password", "employeeId", "departmentId"],
  search: ["employeeId", "designation", "user.name", "user.email"],
  sort: ["createdAt", "name", "employeeId"],
  sortPaths: { name: "user.name" },
  filters: { departmentId: id("Department"), isActive: Joi.boolean() },
  include: { user: publicUser, department: true },
  create: createPerson("teacher", "TEACHER"),
  update: updatePerson("teacher"),
  remove: removePerson("teacher"),
};

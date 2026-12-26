import Joi from "joi";

import { choice, day, email, id, optionalPhone, optionalText, optionalUrl, text } from "../lib/fields.js";

const gender = choice("Gender", ["MALE", "FEMALE", "OTHER"]);

export default {
  model: "student",
  label: "Student",
  tag: "Students",
  body: Joi.object({
    name: text("Name", { min: 2 }),
    registrationNumber: text("Registration number", { max: 40 }),
    gender,
    departmentId: id("Department"),
    email: email().allow(null, ""),
    phone: optionalPhone(),
    address: optionalText("Address", 300),
    dateOfBirth: day("Date of birth").allow(null, ""),
    profileImage: optionalUrl("Profile image"),
    isActive: Joi.boolean().label("Active"),
  }),
  required: ["name", "registrationNumber", "gender", "departmentId"],
  search: ["name", "registrationNumber", "email"],
  sort: ["createdAt", "name", "registrationNumber"],
  filters: { departmentId: id("Department"), gender, isActive: Joi.boolean() },
  include: { department: true, _count: { select: { enrollments: true } } },
  detail: {
    department: true,
    enrollments: { include: { subject: true }, orderBy: { subject: { code: "asc" } } },
    attendances: { orderBy: { date: "desc" }, take: 400 },
    results: { include: { subject: true }, orderBy: { subject: { code: "asc" } } },
  },
};

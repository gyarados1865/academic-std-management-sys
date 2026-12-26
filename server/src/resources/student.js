import Joi from "joi";

import { choice, day, email, id, optionalPhone, optionalText, optionalUrl, text } from "../lib/fields.js";
import { createPerson, publicUser, removePerson, updatePerson } from "../lib/people.js";

const gender = choice("Gender", ["MALE", "FEMALE", "OTHER"]);

export default {
  model: "student",
  label: "Student",
  tag: "Students",
  body: Joi.object({
    name: text("Name", { min: 2 }),
    email: email(),
    password: text("Password", { min: 8, max: 72 }),
    registrationNumber: text("Registration number", { max: 40 }),
    gender,
    departmentId: id("Department"),
    phone: optionalPhone(),
    address: optionalText("Address", 300),
    dateOfBirth: day("Date of birth").allow(null, ""),
    profileImage: optionalUrl("Profile image"),
    isActive: Joi.boolean().label("Active"),
    // The first version of the API called this field "registrationNo".
  }).rename("registrationNo", "registrationNumber", { ignoreUndefined: true, override: false }),
  required: ["name", "email", "password", "registrationNumber", "gender", "departmentId"],
  search: ["registrationNumber", "user.name", "user.email"],
  sort: ["createdAt", "name", "registrationNumber"],
  sortPaths: { name: "user.name" },
  filters: { departmentId: id("Department"), gender, isActive: Joi.boolean() },
  include: { user: publicUser, department: true },
  detail: {
    user: publicUser,
    department: true,
    enrollments: { include: { subject: true } },
    attendances: { orderBy: { date: "desc" }, take: 200 },
    results: { include: { subject: true } },
  },
  create: createPerson("student", "STUDENT"),
  update: updatePerson("student"),
  remove: removePerson("student"),
};

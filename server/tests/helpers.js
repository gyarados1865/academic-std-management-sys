import jwt from "jsonwebtoken";
import request from "supertest";

import app from "../src/app.js";
import prisma from "../src/lib/prisma.js";

let counter = 0;
export const unique = (prefix) => `${prefix}-${process.pid}-${(counter += 1)}`;

export const tokenFor = async (role) => {
  const user = await prisma.user.create({
    data: { name: `Test ${role}`, email: `${unique(role.toLowerCase())}@example.test`, password: "x", role },
  });
  return jwt.sign({ id: user.id, role }, process.env.JWT_SECRET);
};

/** api("post", "/courses", token, body) */
export const api = (method, path, token, body) => {
  const call = request(app)[method](`/api${path}`);
  if (token) call.set("Authorization", `Bearer ${token}`);
  return body === undefined ? call : call.send(body);
};

const create = async (path, token, body) => {
  const response = await api("post", path, token, body);
  if (response.status !== 201) throw new Error(`${path}: ${JSON.stringify(response.body)}`);
  return response.body.data;
};

/** One of everything, linked together. */
export const seed = async (token) => {
  const department = await create("/departments", token, { name: unique("Dept"), code: unique("D") });
  const course = await create("/courses", token, {
    name: unique("Course"),
    code: unique("C"),
    durationYears: 4,
    totalSemesters: 8,
    departmentId: department.id,
  });
  const semester = await create("/semesters", token, { name: "Semester 1", number: 1, courseId: course.id });
  const subject = await create("/subjects", token, {
    name: "Databases",
    code: unique("S"),
    creditHours: 3,
    semesterId: semester.id,
  });
  const student = await create("/students", token, {
    name: "Ayesha Malik",
    email: `${unique("ayesha")}@example.test`,
    password: "Password123!",
    registrationNumber: unique("FA22"),
    gender: "FEMALE",
    departmentId: department.id,
  });
  return { department, course, semester, subject, student };
};

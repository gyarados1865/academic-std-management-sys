import request from "supertest";

import app from "../src/app.js";
import { outbox } from "../src/lib/email.js";
import prisma from "../src/lib/prisma.js";

export const ORIGIN = "http://localhost:5173";
export const PASSWORD = "correct horse battery";

let counter = 0;
export const unique = (prefix) => `${prefix}-${process.pid}-${Date.now().toString(36)}-${(counter += 1)}`;

/** api("post", "/courses", cookie, body) */
export const api = (method, path, cookie, body) => {
  const call = request(app)[method](`/api${path}`).set("Origin", ORIGIN);
  if (cookie) call.set("Cookie", cookie);
  return body === undefined ? call : call.send(body);
};

/** The newest code emailed to an address. */
export const codeFor = async (email) => {
  // Emails go out after the response, so give them a moment.
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const message = outbox.findLast((entry) => entry.to === email && entry.code);
    if (message) {
      outbox.splice(outbox.indexOf(message), 1);
      return message.code;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`No code was emailed to ${email}`);
};

export const cookieFrom = (response) =>
  (response.headers["set-cookie"] ?? []).map((cookie) => cookie.split(";")[0]).join("; ");

/** Requests in one test file all come from one address, so the per-address limits are cleared. */
export const resetLimits = () => prisma.$transaction([prisma.rateLimit.deleteMany(), prisma.throttle.deleteMany()]);

/** Signs up through the real flow: form, emailed code, session. Then an admin says yes, unless the test is about waiting. */
export const signUp = async ({ name = "Test Person", email = `${unique("user")}@example.test`, portal, approved = true } = {}) => {
  await resetLimits();
  await api("post", "/auth/sign-up/email", null, { name, email, password: PASSWORD, portal }).expect(200);
  const otp = await codeFor(email);
  const response = await api("post", "/auth/email-otp/verify-email", null, { email, otp }).expect(200);
  const { id } = response.body.user;
  if (approved) await prisma.user.update({ where: { id }, data: { approval: "APPROVED" } });
  return { id, email, cookie: cookieFrom(response) };
};

const create = async (path, cookie, body) => {
  const response = await api("post", path, cookie, body);
  if (response.status !== 201) throw new Error(`${path}: ${JSON.stringify(response.body)}`);
  return response.body.data;
};

/** One of everything, linked together. */
export const seed = async (cookie) => {
  const department = await create("/departments", cookie, { name: unique("Dept"), code: unique("D").slice(-20) });
  const teacher = await create("/teachers", cookie, { name: "Nadia Aslam", employeeId: unique("E"), departmentId: department.id });
  const course = await create("/courses", cookie, {
    name: unique("Course"),
    code: unique("C").slice(-20),
    durationYears: 4,
    totalSemesters: 8,
    departmentId: department.id,
  });
  const semester = await create("/semesters", cookie, { name: "Semester 1", number: 1, status: "ACTIVE", courseId: course.id });
  const subject = await create("/subjects", cookie, {
    name: "Databases",
    code: unique("S").slice(-20),
    creditHours: 3,
    semesterId: semester.id,
    teacherId: teacher.id,
  });
  const student = await create("/students", cookie, {
    name: "Ayesha Malik",
    registrationNumber: unique("FA22"),
    gender: "FEMALE",
    departmentId: department.id,
  });
  const enrollment = await create("/enrollments", cookie, { studentId: student.id, subjectId: subject.id });
  const attendance = await create("/attendances", cookie, {
    studentId: student.id,
    subjectId: subject.id,
    date: "2026-09-01T08:00:00Z",
    status: "PRESENT",
  });
  const result = await create("/results", cookie, { studentId: student.id, subjectId: subject.id, marks: 85, totalMarks: 100 });
  return { department, teacher, course, semester, subject, student, enrollment, attendance, result };
};

/** Starts and ends like a JPEG. Nothing on the server looks further inside. */
export const jpeg = (fill, size = 2000) =>
  Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size, fill), Buffer.from([0xff, 0xd9])]);
export const upload = (photo) => ({ image: photo.toString("base64") });

import request from "supertest";

import app from "../src/app.js";
import { outbox } from "../src/lib/email.js";
import prisma from "../src/lib/prisma.js";
import { createDepartment } from "../src/services/admin.service.js";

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

export const create = async (path, cookie, body) => {
  const response = await api("post", path, cookie, body);
  if (response.status !== 201) throw new Error(`${path}: ${JSON.stringify(response.body)}`);
  return response.body.data;
};

/** An empty department, and the teacher an admin made its head. */
export const openDepartment = async ({ name = "Dr. Sana Iqbal" } = {}) => {
  const head = await signUp({ name, portal: "teacher" });
  const department = await createDepartment({ name: unique("Dept"), code: unique("D").slice(-20), headId: head.id });
  return { head, department };
};

/** A course, a semester and one subject for a teacher. */
export const addClass = async (cookie, { teacherId = null, number = 1 } = {}) => {
  const course = await create("/courses", cookie, { name: unique("Course"), code: unique("C").slice(-20), durationYears: 4, totalSemesters: 8 });
  const semester = await create("/semesters", cookie, { name: `Semester ${number}`, number, status: "ACTIVE", courseId: course.id });
  const subject = await create("/subjects", cookie, { name: "Databases", code: unique("S").slice(-20), creditHours: 3, semesterId: semester.id, teacherId });
  return { course, semester, subject };
};

/** Asks and is let in. Returns the student's record. */
export const enroll = async (head, student, semesterId, { number = unique("R") } = {}) => {
  const { id } = await create("/student/request", student.cookie, { semesterId, gender: "FEMALE" });
  const { body } = await api("post", `/department/requests/${id}/accept`, head.cookie, { number }).expect(200);
  return prisma.student.findUnique({ where: { id: body.data.id } });
};

/** A department at work: its head, a teacher, and a student with a mark and a result. */
export const seed = async () => {
  const { head, department } = await openDepartment();
  const teacher = await signUp({ name: "Nadia Aslam", portal: "teacher" });
  const student = await signUp({ name: "Ayesha Malik", portal: "student" });
  const teacherRecord = await create("/teachers", head.cookie, { name: "Nadia Aslam", employeeId: unique("E"), email: teacher.email });
  const { course, semester, subject } = await addClass(head.cookie, { teacherId: teacherRecord.id });
  const studentRecord = await enroll(head, student, semester.id);

  const about = { subjectId: subject.id };
  await api("put", "/register", teacher.cookie, { ...about, date: "2026-09-01", marks: [{ studentId: studentRecord.id, status: "PRESENT" }] }).expect(200);
  await api("put", "/marksheet", teacher.cookie, { ...about, totalMarks: 100, marks: [{ studentId: studentRecord.id, marks: 85 }] }).expect(200);
  const [enrollment, attendance, result] = await Promise.all(["enrollment", "attendance", "result"].map((model) => prisma[model].findFirst({ where: about })));

  return { head, teacher, student, department, records: { course, semester, subject, teacher: teacherRecord, student: studentRecord, enrollment, attendance, result } };
};

/** Starts and ends like a JPEG. Nothing on the server looks further inside. */
export const jpeg = (fill, size = 2000) =>
  Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size, fill), Buffer.from([0xff, 0xd9])]);
export const upload = (photo) => ({ image: photo.toString("base64") });

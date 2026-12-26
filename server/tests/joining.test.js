import { beforeAll, beforeEach, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { api, resetLimits, seed, signUp } from "./helpers.js";

const portal = (response) => response.body.data;
const home = async ({ cookie }) => portal(await api("get", "/student", cookie).expect(200));
const classes = async ({ cookie }, search = "") => portal(await api("get", `/student/classes?search=${encodeURIComponent(search)}`, cookie).expect(200));
const requestsOf = async ({ cookie }) => portal(await api("get", "/requests", cookie).expect(200));
const setEmail = (teacher, student, email) => api("patch", `/students/${student.id}`, teacher.cookie, { email }).expect(200);
const open = (teacher, subject, value = true) => api("put", "/requests/open", teacher.cookie, { subjectIds: [subject.id], open: value }).expect(200);

/** A teacher with one class, and a student account their records don't mention. */
const start = async () => {
  const teacher = await signUp({ name: "Imran Rafiq" });
  const student = await signUp({ name: "Hira Yousaf", portal: "student" });
  const records = await seed(teacher.cookie);
  await resetLimits();
  return { ...records, teacher, student };
};

let bob, admin, hamza;
beforeAll(async () => {
  bob = await signUp({ name: "Bob Teacher" });
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
  hamza = await signUp({ name: "Hamza", portal: "student" });
});
beforeEach(resetLimits);

it("only works for classes a teacher has opened", async () => {
  const { teacher, student, subject } = await start();
  const ask = () => api("post", "/student/requests", student.cookie, { subjectId: subject.id, registrationNumber: "FA26-001", gender: "FEMALE" });
  expect((await classes(student)).map(({ id }) => id)).not.toContain(subject.id);
  await ask().expect(404);

  await open(teacher, subject);
  const found = (await classes(student, "imran")).concat(await classes(student, "nadia")).find(({ id }) => id === subject.id);
  expect(found).toEqual({
    id: subject.id,
    code: subject.code,
    name: "Databases",
    teacher: "Nadia Aslam",
    semester: "Semester 1",
    course: expect.any(String),
    standing: null,
    requestId: null,
    isNew: true,
  });
  expect(await classes(student, "100%_")).toEqual([]);
  expect(JSON.stringify(await classes(student))).not.toContain(teacher.email);

  await open(teacher, subject, false);
  await ask().expect(404);
});

it("needs a registration number from someone new, and adds them once accepted", async () => {
  const { teacher, student, subject, department } = await start();
  await open(teacher, subject);
  const missing = await api("post", "/student/requests", student.cookie, { subjectId: subject.id });
  expect(missing.status).toBe(400);
  expect(missing.body.errors.map(({ field }) => field)).toEqual(["registrationNumber", "gender"]);

  const body = { subjectId: subject.id, registrationNumber: "FA26-014", gender: "FEMALE" };
  await api("post", "/student/requests", student.cookie, body).expect(201);
  await api("post", "/student/requests", student.cookie, body).expect(409);
  expect((await classes(student)).find(({ id }) => id === subject.id).standing).toBe("PENDING");

  const [request] = await requestsOf(teacher);
  expect(request).toMatchObject({ status: "PENDING", registrationNumber: "FA26-014", user: { name: "Hira Yousaf", email: student.email }, match: { kind: "new", student: null } });
  expect((await home(student)).records).toEqual([]);

  const { studentId } = portal(await api("post", `/requests/${request.id}/accept`, teacher.cookie).expect(200));
  expect(await prisma.student.findUnique({ where: { id: studentId } })).toMatchObject({
    ownerId: teacher.id,
    name: "Hira Yousaf",
    email: student.email,
    registrationNumber: "FA26-014",
    departmentId: department.id,
  });
  const mine = await home(student);
  expect(mine.classes).toEqual([expect.objectContaining({ id: subject.id, status: "ENROLLED", result: null })]);
  expect(await requestsOf(teacher)).toEqual([]);
  await api("post", `/requests/${request.id}/accept`, teacher.cookie).expect(404);
  await api("post", "/student/requests", student.cookie, body).expect(409);

  // Taken out of the class, they may ask again without repeating their details.
  await prisma.enrollment.deleteMany({ where: { studentId } });
  await api("post", "/student/requests", student.cookie, { subjectId: subject.id }).expect(201);
  expect((await requestsOf(teacher))[0].match).toMatchObject({ kind: "email", student: { id: studentId } });
});

it("links a record that has no address, and refuses one that is someone else's", async () => {
  const { teacher, student, subject } = await start();
  const record = await prisma.student.findFirst({ where: { ownerId: teacher.id } });
  await open(teacher, subject);
  await prisma.enrollment.deleteMany({ where: { ownerId: teacher.id } });
  await api("post", "/student/requests", student.cookie, { subjectId: subject.id, registrationNumber: record.registrationNumber, gender: "FEMALE" }).expect(201);

  await setEmail(teacher, record, "someone.else@example.test");
  const [clash] = await requestsOf(teacher);
  expect(clash.match).toMatchObject({ kind: "clash", student: { name: "Ayesha Malik" } });
  const refused = await api("post", `/requests/${clash.id}/accept`, teacher.cookie);
  expect(refused.status).toBe(409);
  expect((await prisma.student.findUnique({ where: { id: record.id } })).email).toBe("someone.else@example.test");

  await setEmail(teacher, record, null);
  expect((await requestsOf(teacher))[0].match.kind).toBe("link");
  await api("post", `/requests/${clash.id}/accept`, teacher.cookie).expect(200);
  expect((await prisma.student.findUnique({ where: { id: record.id } })).email).toBe(student.email);
  expect((await home(student)).records.map(({ id }) => id)).toEqual([record.id]);
});

it("can be declined, changed to a yes, or withdrawn", async () => {
  const { teacher, student, subject } = await start();
  await open(teacher, subject);
  const body = { subjectId: subject.id, registrationNumber: "FA26-030", gender: "OTHER" };
  const ask = () => api("post", "/student/requests", student.cookie, body);

  const { id: first } = portal(await ask().expect(201));
  await api("delete", `/student/requests/${first}`, hamza.cookie).expect(404);
  await api("delete", `/student/requests/${first}`, student.cookie).expect(200);

  const { id } = portal(await ask().expect(201));
  await api("post", `/requests/${id}/decline`, teacher.cookie).expect(200);
  expect(portal(await api("get", "/student/requests", student.cookie))).toEqual([expect.objectContaining({ id, status: "DECLINED" })]);
  await ask().expect(409);
  await api("delete", `/student/requests/${id}`, student.cookie).expect(404);
  await api("post", `/requests/${id}/accept`, teacher.cookie).expect(200);
  expect((await home(student)).classes).toHaveLength(1);
});

it("is decided by the class's own teacher and nobody else", async () => {
  const { teacher, student, subject } = await start();
  await open(teacher, subject);
  const { id } = portal(await api("post", "/student/requests", student.cookie, { subjectId: subject.id, registrationNumber: "FA26-040", gender: "MALE" }).expect(201));
  expect(await requestsOf(bob)).toEqual([]);
  expect(portal(await api("put", "/requests/open", bob.cookie, { subjectIds: [subject.id], open: false })).count).toBe(0);
  for (const [other, status] of [[bob, 404], [admin, 403]]) {
    await api("post", `/requests/${id}/accept`, other.cookie).expect(status);
    await api("post", `/requests/${id}/decline`, other.cookie).expect(status);
  }
  expect((await prisma.joinRequest.findUnique({ where: { id } })).status).toBe("PENDING");
  // The database refuses a request that names one teacher's class under another.
  await expect(prisma.joinRequest.create({ data: { ownerId: bob.id, userId: hamza.id, subjectId: subject.id } })).rejects.toThrow();
});

it("closes a teacher's classes while they are an admin, and keeps their records", async () => {
  const { teacher, student, subject } = await start();
  await open(teacher, subject);
  const found = async () => portal(await api("get", "/student/classes?search=", student.cookie).expect(200)).some(({ id }) => id === subject.id);
  const become = (role) => api("patch", `/admin/users/${teacher.id}`, admin.cookie, { role }).expect(200);
  expect(await found()).toBe(true);

  await become("admin");
  expect(await found()).toBe(false);
  await api("post", "/student/requests", student.cookie, { subjectId: subject.id, registrationNumber: "FA26-041", gender: "MALE" }).expect(404);
  await api("get", "/subjects", teacher.cookie).expect(403);

  await become("teacher");
  expect(await found()).toBe(true);
  await api("get", `/subjects/${subject.id}`, teacher.cookie).expect(200);
});

it("is limited to a number a day", async () => {
  const { student } = await start();
  const ask = () => api("post", "/student/requests", student.cookie, { subjectId: "nope" });
  for (let count = 0; count < 20; count += 1) await ask().expect(404);
  await ask().expect(429);
});

it("goes with the student's account", async () => {
  const { teacher, student, subject } = await start();
  await open(teacher, subject);
  await api("post", "/student/requests", student.cookie, { subjectId: subject.id, registrationNumber: "FA26-050", gender: "MALE" }).expect(201);
  await api("delete", `/admin/users/${student.id}`, admin.cookie).expect(200);
  expect(await requestsOf(teacher)).toEqual([]);
});

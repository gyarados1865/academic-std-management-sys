import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { api, create, resetLimits, seed, signUp, unique } from "./helpers.js";

let head, teacher, student, stranger, department, records;
beforeAll(async () => {
  ({ head, teacher, student, department, records } = await seed());
  stranger = await signUp({ name: "Hamza Sheikh", portal: "student" });
  await prisma.attendance.deleteMany({ where: { departmentId: department.id } });
});
beforeEach(async () => {
  await resetLimits();
  await prisma.notification.deleteMany();
});

const news = async ({ cookie }) => (await api("get", "/notifications", cookie).expect(200)).body.data;
const titles = async (who) => (await news(who)).items.map(({ title }) => title);
const ago = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const mark = (status, date = ago(1)) =>
  api("put", "/register", teacher.cookie, { subjectId: records.subject.id, date, marks: [{ studentId: records.student.id, status }] }).expect(200);

describe("attendance", () => {
  it("tells the student about an absence once, and takes it back when corrected", async () => {
    await mark("ABSENT");
    const [first] = (await news(student)).items;
    expect(first).toMatchObject({ kind: "attendance", title: "Marked absent in Databases", link: `/student/attendance?class=${records.subject.id}`, readAt: null });
    expect(first.body).toMatch(/^\w+day,? \d+ \w+$/);

    await mark("ABSENT");
    expect((await news(student)).items).toEqual([first]);

    await mark("LATE");
    expect(await titles(student)).toEqual(["Marked late in Databases"]);
    await mark("PRESENT");
    expect(await titles(student)).toEqual([]);
    expect(await titles(stranger)).toEqual([]);
  });

  it("stays quiet about old registers", async () => {
    await mark("ABSENT", ago(40));
    expect(await titles(student)).toEqual([]);
    await mark("PRESENT", ago(40));
  });

  it("warns the student and the teacher below the minimum, and stops above it", async () => {
    for (const days of [30, 29, 28, 27]) await mark("ABSENT", ago(days));
    expect(await titles(student)).toEqual(["Your attendance in Databases is below 75%"]);
    const [warning] = (await news(teacher)).items;
    expect(warning).toMatchObject({ title: "1 student is below 75% in Databases", body: "Ayesha Malik", link: `/analytics?subject=${records.subject.id}` });
    for (const days of [30, 29, 28, 27]) await mark("PRESENT", ago(days));
    expect(await titles(student)).toEqual([]);
    expect(await titles(teacher)).toEqual([]);
  });

  it("follows single records too, including deleted ones", async () => {
    await mark("PRESENT", ago(3));
    const { id } = await prisma.attendance.findFirst({ where: { studentId: records.student.id, date: new Date(ago(3)) } });
    await api("patch", `/attendances/${id}`, teacher.cookie, { status: "ABSENT" }).expect(200);
    expect(await titles(student)).toEqual(["Marked absent in Databases"]);
    await api("delete", `/attendances/${id}`, teacher.cookie).expect(200);
    expect(await titles(student)).toEqual([]);
  });
});

it("tells the student about a result, and again when it changes", async () => {
  const enter = (marks) => api("put", "/marksheet", teacher.cookie, { subjectId: records.subject.id, totalMarks: 100, marks: [{ studentId: records.student.id, marks }] }).expect(200);
  await enter(91);
  const [first] = (await news(student)).items;
  expect(first).toMatchObject({ title: "Your Databases result is in", body: "91 out of 100, grade A+", link: "/student/results" });
  await enter(91);
  expect((await news(student)).items).toEqual([first]);
  await enter(64);
  expect((await news(student)).items).toEqual([expect.objectContaining({ body: "64 out of 100, grade C" })]);
  expect((await news(student)).items[0].id).not.toBe(first.id);
});

describe("a request", () => {
  it("goes from the student to the head and back", async () => {
    const ask = () => api("post", "/student/request", stranger.cookie, { semesterId: records.semester.id, gender: "MALE" });
    await ask().expect(201);
    expect((await news(head)).items).toEqual([expect.objectContaining({ kind: "request", title: "Hamza Sheikh asks to enroll in Semester 1", body: records.course.name, link: "/requests" })]);
    await api("delete", "/student/request", stranger.cookie).expect(200);
    expect(await titles(head)).toEqual([]);

    const { id } = (await ask().expect(201)).body.data;
    await api("post", `/department/requests/${id}/decline`, head.cookie).expect(200);
    expect(await titles(head)).toEqual([]);
    expect((await news(stranger)).items).toEqual([expect.objectContaining({ title: "Your request for Semester 1 was declined", link: "/student/enroll" })]);
    await api("post", `/department/requests/${id}/accept`, head.cookie, { number: unique("R") }).expect(200);
    expect((await news(stranger)).items).toEqual([expect.objectContaining({ title: `You're enrolled in Semester 1 of ${records.course.name}`, body: "Databases", link: "/student" })]);
    // The teacher gets a new face in the register, not a notification about it.
    expect(await titles(teacher)).toEqual([]);
  });

  it("goes from the teacher to the head and back, and so do the subjects they get", async () => {
    const newcomer = await signUp({ name: "Kamran Shah", portal: "teacher" });
    const { id } = await create("/teacher/request", newcomer.cookie, { departmentId: department.id });
    expect(await titles(head)).toEqual(["Kamran Shah asks to join as a teacher"]);
    const accepted = (await api("post", `/department/requests/${id}/accept`, head.cookie, { number: "K-1" }).expect(200)).body.data;
    expect(await titles(head)).toEqual([]);
    expect(await titles(newcomer)).toEqual([`You're now a teacher in ${department.name}`]);

    await prisma.notification.deleteMany();
    const give = (teacherId) => api("patch", `/subjects/${records.subject.id}`, head.cookie, { teacherId }).expect(200);
    await give(accepted.id);
    expect((await news(newcomer)).items).toEqual([expect.objectContaining({ title: "You now teach Databases", body: `${records.course.name}, Semester 1`, link: `/attendance?subject=${records.subject.id}` })]);
    await give(records.teacher.id);
    expect(await titles(newcomer)).toEqual([]);
    expect(await titles(teacher)).toEqual(["You now teach Databases"]);
  });

  it("isn't needed for a subject that is added to the semester", async () => {
    const { id } = await create("/subjects", head.cookie, { name: "Compilers", code: unique("K").slice(-20), creditHours: 3, semesterId: records.semester.id });
    expect(await titles(student)).toEqual(["You're now in Compilers"]);
    await api("delete", `/subjects/${id}`, head.cookie).expect(200);
  });
});

it("tells a teacher that a department is theirs now, and the one before that it isn't", async () => {
  const admin = await signUp({ name: "Admin", email: "admin@example.test" });
  const heir = await signUp({ name: "New Head", portal: "teacher" });
  await prisma.notification.deleteMany();
  await api("patch", `/admin/departments/${department.id}`, admin.cookie, { headId: heir.id }).expect(200);
  expect(await titles(heir)).toEqual([`You're now the head of ${department.name}`]);
  expect(await titles(head)).toEqual([`You're no longer the head of ${department.name}`]);
  await api("patch", `/admin/departments/${department.id}`, admin.cookie, { headId: head.id }).expect(200);
  expect(await titles(heir)).toEqual([`You're no longer the head of ${department.name}`]);
  expect(await titles(head)).toEqual([`You're now the head of ${department.name}`]);
});

describe("the list", () => {
  it("can be read and cleared by its owner and nobody else", async () => {
    await mark("ABSENT");
    await api("put", "/marksheet", teacher.cookie, { subjectId: records.subject.id, totalMarks: 10, marks: [{ studentId: records.student.id, marks: 7 }] }).expect(200);
    const { items, unread } = await news(student);
    expect(unread).toBe(2);
    expect(JSON.stringify(items)).not.toContain(teacher.id);

    const read = (who, body = {}) => api("put", "/notifications/read", who.cookie, body).expect(200);
    expect((await read(stranger, { ids: [items[0].id] })).body.data.count).toBe(0);
    await read(stranger);
    await api("delete", "/notifications", stranger.cookie).expect(200);
    expect((await news(student)).unread).toBe(2);

    await read(student, { ids: [items[0].id] });
    expect((await news(student)).unread).toBe(1);
    await read(student);
    expect(await news(student)).toMatchObject({ unread: 0, items: [{}, {}] });
    await api("delete", "/notifications", student.cookie).expect(200);
    expect(await news(student)).toEqual({ items: [], unread: 0 });
  });

  it("never stops the work it is about", async () => {
    await prisma.$executeRawUnsafe(`ALTER TABLE "Notification" RENAME TO "Elsewhere"`);
    try {
      await mark("ABSENT");
      expect(await prisma.attendance.count({ where: { studentId: records.student.id, status: "ABSENT" } })).toBe(1);
    } finally {
      await prisma.$executeRawUnsafe(`ALTER TABLE "Elsewhere" RENAME TO "Notification"`);
    }
  });
});

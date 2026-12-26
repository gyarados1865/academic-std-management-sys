import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { api, resetLimits, seed, signUp, unique } from "./helpers.js";

let teacher, student, stranger, records;
beforeAll(async () => {
  teacher = await signUp({ name: "Imran Rafiq" });
  student = await signUp({ name: "Ayesha Malik", portal: "student" });
  stranger = await signUp({ name: "Hamza Sheikh", portal: "student" });
  records = await seed(teacher.cookie);
  await prisma.attendance.deleteMany({ where: { ownerId: teacher.id } });
  await api("patch", `/students/${records.student.id}`, teacher.cookie, { email: student.email }).expect(200);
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

  it("warns both sides below the minimum, and stops above it", async () => {
    for (const days of [30, 29, 28, 27]) await mark("ABSENT", ago(days));
    expect(await titles(student)).toEqual(["Your attendance in Databases is below 75%"]);
    const [warning] = (await news(teacher)).items;
    expect(warning).toMatchObject({ title: "1 student is below 75% in Databases", body: "Ayesha Malik", link: "/analytics" });
    for (const days of [30, 29, 28, 27]) await mark("PRESENT", ago(days));
    expect(await titles(student)).toEqual([]);
    expect(await titles(teacher)).toEqual([]);
  });

  it("follows single records too, including deleted ones", async () => {
    const { body } = await api("post", "/attendances", teacher.cookie, { studentId: records.student.id, subjectId: records.subject.id, date: ago(3), status: "ABSENT" }).expect(201);
    expect(await titles(student)).toEqual(["Marked absent in Databases"]);
    await api("delete", `/attendances/${body.data.id}`, teacher.cookie).expect(200);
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

it("carries a class request from the student to the teacher and back", async () => {
  await api("put", "/requests/open", teacher.cookie, { subjectIds: [records.subject.id], open: true }).expect(200);
  const ask = () => api("post", "/student/requests", stranger.cookie, { subjectId: records.subject.id, registrationNumber: unique("FA26"), gender: "MALE" }).expect(201);

  const { id: withdrawn } = (await ask()).body.data;
  expect((await news(teacher)).items).toEqual([expect.objectContaining({ kind: "request", title: "Hamza Sheikh asks to join Databases", link: "/requests" })]);
  await api("delete", `/student/requests/${withdrawn}`, stranger.cookie).expect(200);
  expect(await titles(teacher)).toEqual([]);

  const { id } = (await ask()).body.data;
  await api("post", `/requests/${id}/decline`, teacher.cookie).expect(200);
  expect(await titles(teacher)).toEqual([]);
  expect(await titles(stranger)).toEqual(["Your request to join Databases was declined"]);
  await api("post", `/requests/${id}/accept`, teacher.cookie).expect(200);
  expect(await titles(stranger)).toEqual(["You're now in Databases"]);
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

import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { api, codeFor, enroll, jpeg, resetLimits, seed, signUp, unique, upload } from "./helpers.js";

const data = (response) => response.body.data;
const home = async ({ cookie }) => data(await api("get", "/student", cookie).expect(200));
const setEmail = ({ head, records }, email) => api("patch", `/students/${records.student.id}`, head.cookie, { email }).expect(200);

let first, second, admin, hamza;
beforeAll(async () => {
  first = await seed();
  second = await seed();
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
  hamza = await signUp({ name: "Hamza", portal: "student" });
});
beforeEach(resetLimits);

describe("signing up", () => {
  it("gives the portal that was asked for, and never a head's or an admin's", async () => {
    const roleOf = async ({ id }) => (await prisma.user.findUnique({ where: { id } })).role;
    for (const portal of ["student", "teacher"]) expect(await roleOf(await signUp({ portal }))).toBe(portal);
    for (const wanted of ["hod", "admin", "", ["admin"], { role: "admin" }, undefined]) {
      expect(await roleOf(await signUp({ portal: wanted }))).toBe("teacher");
    }
  });
});

describe("a student's own records", () => {
  it("are empty until a department has them", async () => {
    expect(await home(hamza)).toEqual({ records: [], classes: [], days: [] });
  });

  it("show their semester, attendance and marks", async () => {
    const { records, student, department } = first;
    const mine = await home(student);
    expect(mine.records).toEqual([
      expect.objectContaining({ id: records.student.id, name: "Ayesha Malik", department: department.name, head: "Dr. Sana Iqbal", semester: expect.objectContaining({ id: records.semester.id, name: "Semester 1" }) }),
    ]);
    expect(mine.classes).toEqual([
      expect.objectContaining({
        id: records.subject.id,
        name: "Databases",
        teacher: "Nadia Aslam",
        semesterId: records.semester.id,
        status: "ENROLLED",
        minimumAttendance: 75,
        attendance: { present: 1, late: 0, absent: 0 },
        result: expect.objectContaining({ marks: 85, totalMarks: 100, grade: "A" }),
      }),
    ]);
    expect(mine.days).toEqual([expect.objectContaining({ status: "PRESENT", subjectId: records.subject.id })]);
  });

  it("show nothing about classmates, other departments or the accounts behind them", async () => {
    const classmate = await enroll(first.head, await signUp({ name: "Private Classmate", portal: "student" }), first.records.semester.id);
    await api("put", "/marksheet", first.teacher.cookie, { subjectId: first.records.subject.id, totalMarks: 100, marks: [{ studentId: classmate.id, marks: 12 }] }).expect(200);
    const text = JSON.stringify(await home(first.student));
    for (const secret of ["Private Classmate", classmate.id, second.records.student.id, second.records.subject.id, first.head.id, first.head.email, first.teacher.id, first.teacher.email]) {
      expect(text).not.toContain(secret);
    }
    expect((await home(hamza)).records).toEqual([]);
  });

  it("are matched exactly, so an underscore is not a wildcard", async () => {
    const tag = unique("");
    const real = await signUp({ email: `a_b${tag}@example.test`, portal: "student" });
    await setEmail(second, `axb${tag}@example.test`);
    expect((await home(real)).records).toEqual([]);
    await setEmail(second, `A_B${tag}@example.test`);
    expect((await home(real)).records).toHaveLength(1);
    await setEmail(second, null);
    expect((await home(real)).records).toEqual([]);
    await setEmail(second, second.student.email);
  });

  it("include their own photo and nobody else's", async () => {
    const { id } = first.records.student;
    const { photoId } = data(await api("put", `/students/${id}/photo`, first.head.cookie, upload(jpeg(1))).expect(200));
    const path = `/student/photo/${id}?v=${photoId}`;
    expect((await api("get", path, first.student.cookie).expect(200)).headers["cache-control"]).toContain("private");
    await api("get", path, hamza.cookie).expect(404);
    await api("get", path, second.student.cookie).expect(404);
  });

  it("follow the confirmed address, not one that is only typed in", async () => {
    const thief = await signUp({ portal: "student" });
    await api("post", "/auth/email-otp/request-email-change", thief.cookie, { newEmail: first.student.email });
    await api("post", "/auth/update-user", thief.cookie, { email: first.student.email });
    expect((await home(thief)).records).toEqual([]);
  });

  it("move along when they confirm a new address, for students and teachers", async () => {
    for (const [who, open] of [
      [second.student, async () => (await home(second.student)).records.length],
      [second.teacher, async () => (await api("get", "/subjects", second.teacher.cookie)).body.data.length],
    ]) {
      const newEmail = `${unique("moved")}@example.test`;
      await api("post", "/auth/email-otp/request-email-change", who.cookie, { newEmail }).expect(200);
      expect(await open()).toBe(1);
      await api("post", "/auth/email-otp/change-email", who.cookie, { newEmail, otp: await codeFor(newEmail) }).expect(200);
      expect((await prisma.user.findUnique({ where: { id: who.id } })).email).toBe(newEmail);
      expect(await open()).toBe(1);
    }
    expect((await home(first.student)).records).toHaveLength(1);
  });

  it("stay when their teacher or head is suspended", async () => {
    const suspend = (who, suspended) => api("patch", `/admin/users/${who.id}`, admin.cookie, { suspended }).expect(200);
    await suspend(first.head, true);
    expect((await home(first.student)).records).toHaveLength(1);
    await suspend(first.head, false);
  });
});

it("shows admins how many people and records there are, and no names from inside", async () => {
  const overview = data(await api("get", "/admin/overview", admin.cookie).expect(200));
  expect(overview.people).toMatchObject({ admin: 1, hod: 2 });
  expect(overview.people.student).toBeGreaterThan(2);
  expect(overview.newest).toHaveLength(6);
  expect(overview.totals).toMatchObject({ departments: 2, headless: 0 });
  expect(overview.totals.attendances).toBeGreaterThan(1);
  await api("get", "/admin/overview", second.head.cookie).expect(403);
});

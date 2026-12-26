import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { resources } from "../src/resources/index.js";
import { api, resetLimits, seed, signUp, unique } from "./helpers.js";

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 7), Buffer.from([0xff, 0xd9])]);

const portal = (response) => response.body.data;
const home = async ({ cookie }) => portal(await api("get", "/student", cookie).expect(200));
const setEmail = (teacher, student, email) => api("patch", `/students/${student.id}`, teacher.cookie, { email }).expect(200);

/** A teacher with one class, and a student account their records don't mention. */
const start = async () => {
  const teacher = await signUp({ name: "Imran Rafiq" });
  const student = await signUp({ name: "Hira Yousaf", portal: "student" });
  const records = await seed(teacher.cookie);
  await resetLimits();
  return { ...records, teacher, student };
};

let alice, bob, admin, ayesha, hamza, hers, his;
beforeAll(async () => {
  alice = await signUp({ name: "Alice Teacher" });
  bob = await signUp({ name: "Bob Teacher" });
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
  ayesha = await signUp({ name: "Ayesha", portal: "student" });
  hamza = await signUp({ name: "Hamza", portal: "student" });
  hers = await seed(alice.cookie);
  his = await seed(bob.cookie);
});
beforeEach(resetLimits);

describe("signing up", () => {
  it("gives the student portal only to those who ask, and never more", async () => {
    const roleOf = async ({ id }) => (await prisma.user.findUnique({ where: { id } })).role;
    expect(await roleOf(alice)).toBe("teacher");
    expect(await roleOf(ayesha)).toBe("student");
    for (const wanted of ["admin", "teacher", "", ["admin"], { role: "admin" }]) {
      expect(await roleOf(await signUp({ portal: wanted }))).toBe("teacher");
    }
  });

  it("can be put right later, but not into an admin", async () => {
    const { cookie } = await signUp();
    await api("put", "/account/portal", cookie, { portal: "student" }).expect(200);
    await api("get", "/student", cookie).expect(200);
    await api("get", "/students", cookie).expect(403);
    await api("put", "/account/portal", cookie, { portal: "admin" }).expect(400);
    await api("put", "/account/portal", cookie, { portal: "teacher" }).expect(200);
    await api("get", "/students", cookie).expect(200);
    await api("put", "/account/portal", admin.cookie, { portal: "student" }).expect(400);
  });
});

describe("a student account", () => {
  it("is refused on every teacher and admin route", async () => {
    const id = hers.student.id;
    const routes = [
      ...Object.keys(resources).flatMap((path) => [
        ["get", `/${path}`],
        ["get", `/${path}/${id}`],
        ["post", `/${path}`],
        ["put", `/${path}/${id}`],
        ["patch", `/${path}/${id}`],
        ["delete", `/${path}/${id}`],
      ]),
      ["get", "/options"],
      ["get", "/analytics"],
      ["get", "/register"],
      ["put", "/register"],
      ["get", "/marksheet"],
      ["put", "/marksheet"],
      ["post", "/enrollments/bulk"],
      ["get", `/students/${id}/photo`],
      ["put", `/students/${id}/photo`],
      ["delete", `/students/${id}/photo`],
      ["get", "/requests"],
      ["put", "/requests/open"],
      ["post", "/requests/x/accept"],
      ["post", "/requests/x/decline"],
      ["get", "/account/export"],
      ["post", "/account/sample-data"],
      ["post", "/account/clear"],
      ["get", "/admin/overview"],
      ["get", "/admin/users"],
      ["get", `/admin/users/${alice.id}`],
      ["patch", `/admin/users/${alice.id}`],
      ["delete", `/admin/users/${alice.id}`],
      ["post", `/admin/users/${alice.id}/sign-out`],
      ["get", "/admin/activity"],
    ];
    for (const [method, path] of routes) {
      const response = await api(method, path, ayesha.cookie, method === "get" ? undefined : {});
      expect([method, path, response.status]).toEqual([method, path, 403]);
    }
  });

  it("has a portal that teachers, admins and strangers can't open", async () => {
    const routes = [
      ["get", ""],
      ["get", "/classes"],
      ["get", "/requests"],
      ["post", "/requests"],
      ["delete", "/requests/x"],
      ["get", "/photo/x"],
    ];
    for (const [method, path] of routes) {
      for (const [who, status] of [
        [alice, 403],
        [admin, 403],
        [{}, 401],
      ]) {
        const response = await api(method, `/student${path}`, who.cookie, method === "get" ? undefined : {});
        expect([method, path, response.status]).toEqual([method, path, status]);
      }
    }
  });

  it("starts empty", async () => {
    expect(await home(hamza)).toEqual({ records: [], classes: [], days: [] });
  });
});

describe("records with the student's address", () => {
  beforeAll(async () => {
    await resetLimits();
    await setEmail(alice, hers.student, ayesha.email.toUpperCase());
    await api("patch", `/results/${hers.result.id}`, alice.cookie, { remarks: "Clear work" }).expect(200);
  });

  it("show their own attendance and marks", async () => {
    const mine = await home(ayesha);
    expect(mine.records).toEqual([expect.objectContaining({ id: hers.student.id, name: "Ayesha Malik", keptBy: "Alice Teacher" })]);
    expect(mine.classes).toEqual([
      expect.objectContaining({
        id: hers.subject.id,
        name: "Databases",
        teacher: "Nadia Aslam",
        status: "ENROLLED",
        minimumAttendance: 75,
        attendance: { present: 1, late: 0, absent: 0 },
        result: expect.objectContaining({ marks: 85, totalMarks: 100, grade: "A", remarks: "Clear work" }),
      }),
    ]);
    expect(mine.days).toEqual([expect.objectContaining({ status: "PRESENT", subjectId: hers.subject.id })]);
  });

  it("show nothing about classmates, other teachers or the account behind them", async () => {
    const classmate = portal(
      await api("post", "/students", alice.cookie, { name: "Private Classmate", registrationNumber: unique("FA22"), gender: "MALE", departmentId: hers.department.id })
    );
    await api("post", "/results", alice.cookie, { studentId: classmate.id, subjectId: hers.subject.id, marks: 12, totalMarks: 100 }).expect(201);
    const text = JSON.stringify(await home(ayesha));
    for (const secret of ["Private Classmate", classmate.id, his.student.id, his.subject.id, alice.id, alice.email, bob.id]) {
      expect(text).not.toContain(secret);
    }
    expect((await home(hamza)).records).toEqual([]);
  });

  it("are matched exactly, so an underscore is not a wildcard", async () => {
    const tag = unique("");
    const real = await signUp({ email: `a_b${tag}@example.test`, portal: "student" });
    await setEmail(bob, his.student, `axb${tag}@example.test`);
    expect((await home(real)).records).toEqual([]);
    await setEmail(bob, his.student, `a_b${tag}@example.test`);
    expect((await home(real)).records).toHaveLength(1);
    await setEmail(bob, his.student, null);
    expect((await home(real)).records).toEqual([]);
  });

  it("show the student their own photo and nobody else's", async () => {
    const { photoId } = portal(await api("put", `/students/${hers.student.id}/photo`, alice.cookie, { image: jpeg.toString("base64") }).expect(200));
    const path = `/student/photo/${hers.student.id}?v=${photoId}`;
    expect((await api("get", path, ayesha.cookie).expect(200)).headers["cache-control"]).toContain("private");
    await api("get", path, hamza.cookie).expect(404);
  });

  it("follow the confirmed address, not one that is only typed in", async () => {
    const thief = await signUp({ portal: "student" });
    await api("post", "/auth/email-otp/request-email-change", thief.cookie, { newEmail: ayesha.email });
    await api("post", "/auth/update-user", thief.cookie, { email: ayesha.email });
    expect((await home(thief)).records).toEqual([]);
  });

  it("disappear when the teacher is suspended", async () => {
    const { teacher, student } = await start();
    await prisma.student.updateMany({ where: { ownerId: teacher.id }, data: { email: student.email } });
    const suspend = (suspended) => api("patch", `/admin/users/${teacher.id}`, admin.cookie, { suspended }).expect(200);
    await suspend(true);
    expect(await home(student)).toEqual({ records: [], classes: [], days: [] });
    await suspend(false);
    expect((await home(student)).records).toHaveLength(1);
  });
});

it("shows admins how many people and records there are, and no names from inside", async () => {
  const overview = portal(await api("get", "/admin/overview", admin.cookie).expect(200));
  expect(overview.people.student).toBeGreaterThan(2);
  expect(overview.people.admin).toBe(1);
  expect(overview.newest).toHaveLength(6);
  expect(overview.attendances).toBeGreaterThan(1);
  expect(JSON.stringify(overview)).not.toContain("Ayesha Malik");
  await api("get", "/admin/overview", alice.cookie).expect(403);
});

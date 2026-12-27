import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { resources } from "../src/resources/index.js";
import { api, resetLimits, seed, signUp } from "./helpers.js";

/** URL path → the record Alice owns there. */
const recordKeys = {
  departments: "department",
  courses: "course",
  semesters: "semester",
  subjects: "subject",
  teachers: "teacher",
  students: "student",
  enrollments: "enrollment",
  attendances: "attendance",
  results: "result",
};
const change = {
  departments: { name: "Stolen" },
  courses: { name: "Stolen" },
  semesters: { name: "Stolen" },
  subjects: { name: "Stolen" },
  teachers: { name: "Stolen" },
  students: { name: "Stolen" },
  enrollments: { status: "DROPPED" },
  attendances: { status: "ABSENT" },
  results: { marks: 1 },
};
const paths = Object.keys(resources);

let alice, bob, admin, hers, his;

beforeAll(async () => {
  alice = await signUp({ name: "Alice" });
  bob = await signUp({ name: "Bob" });
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
  hers = await seed(alice.cookie);
  his = await seed(bob.cookie);
});
beforeEach(resetLimits);

const snapshot = () =>
  Promise.all(Object.values(recordKeys).map((model) => prisma[model].findMany({ where: { ownerId: alice.id }, orderBy: { id: "asc" } })));

it("covers every resource", () => {
  expect(Object.keys(recordKeys).sort()).toEqual([...paths].sort());
});

describe("bob cannot reach Alice's records", () => {
  const cookie = () => bob.cookie;

  it.each(paths)("in %s", async (path) => {
    const before = await snapshot();
    const { id } = hers[recordKeys[path]];

    const list = await api("get", `/${path}?limit=100`, cookie());
    expect(list.status).toBe(200);
    expect(JSON.stringify(list.body)).not.toContain(id);

    expect((await api("get", `/${path}/${id}`, cookie())).status).toBe(404);
    expect((await api("put", `/${path}/${id}`, cookie(), change[path])).status).toBe(404);
    expect((await api("patch", `/${path}/${id}`, cookie(), change[path])).status).toBe(404);
    expect((await api("delete", `/${path}/${id}`, cookie())).status).toBe(404);

    expect(await snapshot()).toEqual(before);
  });
});

it("needs a session on every route", async () => {
  const routes = [
    ...paths.flatMap((path) => [["get", `/${path}`], ["get", `/${path}/x`], ["post", `/${path}`], ["put", `/${path}/x`], ["patch", `/${path}/x`], ["delete", `/${path}/x`]]),
    ["get", "/options"],
    ["get", "/analytics"],
    ["get", "/register"],
    ["put", "/register"],
    ["get", "/marksheet"],
    ["put", "/marksheet"],
    ["post", "/enrollments/bulk"],
    ["get", "/students/x/photo"],
    ["put", "/students/x/photo"],
    ["delete", "/students/x/photo"],
    ["get", "/teachers/x/photo"],
    ["put", "/teachers/x/photo"],
    ["delete", "/teachers/x/photo"],
    ["get", "/account/photo"],
    ["put", "/account/photo"],
    ["delete", "/account/photo"],
    ["patch", "/account/card"],
    ["get", "/account/export"],
    ["post", "/account/sample-data"],
    ["post", "/account/clear"],
    ["get", "/requests"],
    ["put", "/requests/open"],
    ["post", "/requests/x/accept"],
    ["post", "/requests/x/decline"],
    ["get", "/notifications"],
    ["put", "/notifications/read"],
    ["delete", "/notifications"],
    ["get", "/student"],
    ["get", "/admin/overview"],
    ["get", "/admin/users"],
    ["get", "/admin/activity"],
    ["get", "/admin/users/x/photo"],
    ["patch", "/admin/users/x"],
    ["delete", "/admin/users/x"],
  ];
  const statuses = await Promise.all(routes.map(([method, path]) => api(method, path).then(({ status }) => status)));
  expect(new Set(statuses)).toEqual(new Set([401]));
});

describe("Bob cannot attach his records to Alice's", () => {
  const attempts = () => [
    ["/courses", { name: "C1", code: "C1", durationYears: 1, totalSemesters: 2, departmentId: hers.department.id }],
    ["/teachers", { name: "T1", employeeId: "T1", departmentId: hers.department.id }],
    ["/students", { name: "S1", registrationNumber: "S1", gender: "MALE", departmentId: hers.department.id }],
    ["/semesters", { name: "S2", number: 2, courseId: hers.course.id }],
    ["/subjects", { name: "J1", code: "J1", creditHours: 1, semesterId: hers.semester.id }],
    ["/subjects", { name: "J2", code: "J2", creditHours: 1, semesterId: his.semester.id, teacherId: hers.teacher.id }],
    ["/enrollments", { studentId: hers.student.id, subjectId: his.subject.id }],
    ["/enrollments", { studentId: his.student.id, subjectId: hers.subject.id }],
    ["/attendances", { studentId: hers.student.id, subjectId: his.subject.id, date: "2026-09-02", status: "PRESENT" }],
    ["/results", { studentId: hers.student.id, subjectId: hers.subject.id, marks: 1, totalMarks: 2 }],
    ["/enrollments/bulk", { studentIds: [hers.student.id], subjectId: his.subject.id }],
  ];

  it("when creating", async () => {
    for (const [path, body] of attempts()) {
      const response = await api("post", path, bob.cookie, body);
      expect([path, response.status]).toEqual([path, 400]);
    }
  });

  it("when updating", async () => {
    expect((await api("patch", `/students/${his.student.id}`, bob.cookie, { departmentId: hers.department.id })).status).toBe(400);
    expect((await api("patch", `/results/${his.result.id}`, bob.cookie, { subjectId: hers.subject.id })).status).toBe(400);
  });

  it("by sending an owner", async () => {
    const body = { name: "Planted", code: "PLANT", ownerId: alice.id };
    const created = await api("post", "/departments", bob.cookie, body);
    expect(created.status).toBe(201);
    const stored = await prisma.department.findUnique({ where: { id: created.body.data.id } });
    expect(stored.ownerId).toBe(bob.id);
  });

  it("even if the application code had a bug, because the database refuses", async () => {
    await expect(
      prisma.course.create({
        data: { ownerId: bob.id, departmentId: hers.department.id, name: "Bug", code: "BUG", durationYears: 1, totalSemesters: 1 },
      })
    ).rejects.toMatchObject({ code: "P2003" });
  });
});

describe("summaries only count the caller's records", () => {
  it("in the register and marksheet", async () => {
    const mark = { studentId: hers.student.id, status: "ABSENT" };
    expect((await api("get", `/register?subjectId=${hers.subject.id}&date=2026-09-01`, bob.cookie)).status).toBe(404);
    expect((await api("get", `/marksheet?subjectId=${hers.subject.id}`, bob.cookie)).status).toBe(404);
    expect((await api("put", "/register", bob.cookie, { subjectId: hers.subject.id, date: "2026-09-01", marks: [mark] })).status).toBe(404);
    expect((await api("put", "/register", bob.cookie, { subjectId: his.subject.id, date: "2026-09-01", marks: [mark] })).status).toBe(400);
    expect((await api("put", "/marksheet", bob.cookie, { subjectId: his.subject.id, totalMarks: 10, marks: [{ studentId: hers.student.id, marks: 1 }] })).status).toBe(400);
  });

  it("in analytics, options and exports", async () => {
    const range = "from=2026-08-01&to=2026-12-31";
    for (const filter of ["", `&subjectId=${hers.subject.id}`, `&departmentId=${hers.department.id}`]) {
      const { body } = await api("get", `/analytics?${range}${filter}`, bob.cookie);
      expect(JSON.stringify(body)).not.toContain("Ayesha");
    }

    const secrets = [alice.id, alice.email, ...Object.values(hers).map((record) => record.id)];
    for (const path of ["/options", "/account/export", `/analytics?${range}`]) {
      const text = JSON.stringify((await api("get", path, bob.cookie)).body);
      for (const secret of secrets) expect(text).not.toContain(secret);
    }
  });

  it("when clearing a workspace", async () => {
    const before = await snapshot();
    const carol = await signUp({ name: "Carol" });
    await api("post", "/account/sample-data", carol.cookie).expect(201);
    await api("post", "/account/clear", carol.cookie, { confirm: "DELETE" }).expect(200);
    expect(await snapshot()).toEqual(before);
  });
});

it("has no workspace for admins", async () => {
  const before = await snapshot();
  const routes = [
    ...paths.flatMap((path) => {
      const one = `/${path}/${hers[recordKeys[path]].id}`;
      return [["get", `/${path}`], ["get", one], ["post", `/${path}`, change[path]], ["put", one, change[path]], ["patch", one, change[path]], ["delete", one]];
    }),
    ["get", "/options"],
    ["get", "/analytics?from=2026-08-01&to=2026-12-31"],
    ["get", `/register?subjectId=${hers.subject.id}&date=2026-09-01`],
    ["put", "/register", {}],
    ["get", `/marksheet?subjectId=${hers.subject.id}`],
    ["put", "/marksheet", {}],
    ["post", "/enrollments/bulk", {}],
    ["get", "/requests"],
    ["put", "/requests/open", {}],
    ["get", `/students/${hers.student.id}/photo`],
    ["get", `/teachers/${hers.teacher.id}/photo`],
    ["get", "/account/export"],
    ["post", "/account/sample-data"],
    ["post", "/account/clear", { confirm: "DELETE" }],
  ];
  for (const [method, path, body] of routes) {
    const response = await api(method, path, admin.cookie, body);
    expect([method, path, response.status]).toEqual([method, path, 403]);
  }
  expect(await snapshot()).toEqual(before);
});

describe("admin pages", () => {
  it("are closed to everyone else", async () => {
    for (const [method, path, body] of [
      ["get", "/admin/users"],
      ["get", `/admin/users/${alice.id}`],
      ["get", "/admin/activity"],
      ["get", "/admin/overview"],
      ["patch", `/admin/users/${bob.id}`, { role: "admin" }],
      ["post", `/admin/users/${alice.id}/sign-out`],
      ["delete", `/admin/users/${alice.id}`],
    ]) {
      expect((await api(method, path, bob.cookie, body)).status).toBe(403);
    }
  });

  it("show accounts and totals, never names from inside a workspace", async () => {
    const pages = await Promise.all(["/admin/users", `/admin/users/${alice.id}`, "/admin/activity", "/admin/overview"].map((path) => api("get", path, admin.cookie)));
    const text = JSON.stringify(pages.map(({ body }) => body));
    expect(text).toContain(alice.email);
    for (const record of Object.values(hers)) expect(text).not.toContain(record.id);
    expect(text).not.toMatch(/Ayesha|Databases|password|token/i);
  });
});

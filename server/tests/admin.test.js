import { beforeAll, beforeEach, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { PASSWORD, api, resetLimits, seed, signUp } from "./helpers.js";

let admin, person;

beforeAll(async () => {
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
  person = await signUp({ name: "Omar Farooq" });
});
beforeEach(resetLimits);

const signIn = () => api("post", "/auth/sign-in/email", null, { email: person.email, password: PASSWORD });

it("searches and filters accounts", async () => {
  const total = async (query) => (await api("get", `/admin/users?${query}`, admin.cookie)).body.pagination.total;
  expect(await total("search=omar")).toBe(1);
  expect(await total("role=admin")).toBe(1);
  expect(await total("status=suspended")).toBe(0);
  expect(await total("status=&role=&search=")).toBe(2);
});

it("suspends at once, and restores", async () => {
  await api("patch", `/admin/users/${person.id}`, admin.cookie, { suspended: true }).expect(200);
  expect((await api("get", "/students", person.cookie)).status).toBe(401);

  const refused = await signIn();
  expect(refused.status).toBe(403);
  expect(refused.body.message).toMatch(/suspended/);

  await api("patch", `/admin/users/${person.id}`, admin.cookie, { suspended: false }).expect(200);
  expect((await signIn()).status).toBe(200);
});

it("promotes and demotes, effective on the next request", async () => {
  const other = await signUp({ name: "Second Admin" });
  await api("patch", `/admin/users/${other.id}`, admin.cookie, { role: "admin" }).expect(200);
  expect((await api("get", "/admin/users", other.cookie)).status).toBe(200);
  await api("patch", `/admin/users/${other.id}`, admin.cookie, { role: "teacher" }).expect(200);
  expect((await api("get", "/admin/users", other.cookie)).status).toBe(403);
});

it("never lets admins lock themselves out", async () => {
  for (const [method, path, body] of [
    ["patch", "", { role: "teacher" }],
    ["patch", "", { suspended: true }],
    ["post", "/sign-out"],
    ["delete", ""],
  ]) {
    const response = await api(method, `/admin/users/${admin.id}${path}`, admin.cookie, body);
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("OWN_ACCOUNT");
  }
});

it("reports sign-ups and activity", async () => {
  const { body } = await api("get", "/admin/activity?days=7", admin.cookie);
  expect(body.data.daily).toHaveLength(7);
  expect(body.data.daily.at(-1).signUps).toBeGreaterThanOrEqual(2);
  expect(body.data.totals.users).toBe(await prisma.user.count());
  expect(body.data.recent[0]).toHaveProperty("action");
});

it("deletes accounts, and keeps the department's records and the activity count", async () => {
  const { head, teacher, student, department } = await seed();
  for (const gone of [head, teacher, student]) {
    await api("delete", `/admin/users/${gone.id}`, admin.cookie).expect(200);
    expect((await api("get", "/notifications", gone.cookie)).status).toBe(401);
  }
  for (const table of ["student", "teacher", "attendance", "result"]) expect(await prisma[table].count({ where: { departmentId: department.id } })).toBe(1);
  expect(await prisma.activity.count({ where: { userId: null } })).toBeGreaterThan(0);
});

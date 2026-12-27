import { beforeAll, beforeEach, expect, it } from "vitest";

import { outbox } from "../src/lib/email.js";
import prisma from "../src/lib/prisma.js";
import { PASSWORD, api, cookieFrom, resetLimits, seed, signUp } from "./helpers.js";

let admin, second;
beforeAll(async () => {
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
  second = await signUp({ name: "Second Admin" });
  await api("patch", `/admin/users/${second.id}`, admin.cookie, { role: "admin" }).expect(200);
});
beforeEach(resetLimits);

const decide = (person, body, by = admin) => api("patch", `/admin/users/${person.id}`, by.cookie, body);
const news = async ({ cookie }) => (await api("get", "/notifications", cookie).expect(200)).body.data;
const emailsTo = async (email) => {
  // Emails go out after the response.
  await new Promise((resolve) => setTimeout(resolve, 100));
  return outbox.filter((message) => message.to === email);
};
const listed = async (status) => (await api("get", `/admin/users?status=${status}&limit=100`, admin.cookie).expect(200)).body.data.map(({ id }) => id);

it("lets the first admin in without anyone's approval", async () => {
  expect((await prisma.user.findUnique({ where: { id: admin.id } })).approval).toBe("APPROVED");
  await api("get", "/admin/users", admin.cookie).expect(200);
});

it.each(["student", "teacher", "hod"])("keeps a new %s out of everything until an admin says yes", async (portal) => {
  const person = await signUp({ name: "New Person", portal, approved: false });
  const session = await api("get", "/auth/get-session", person.cookie);
  expect(session.body.user).toMatchObject({ role: portal, approval: "PENDING" });

  const routes = ["/student", "/student/programmes", "/teacher", "/teacher/departments", "/department", "/department/requests", "/students", "/options", "/notifications", "/admin/users"];
  for (const path of routes) {
    const response = await api("get", path, person.cookie);
    expect([path, response.status, response.body.code]).toEqual([path, 403, "NOT_APPROVED"]);
  }
  await api("post", "/department", person.cookie, { name: "Early", code: "EARLY" }).expect(403);
  // Nor can they say it themselves.
  await api("post", "/auth/update-user", person.cookie, { approval: "APPROVED" });
  await decide(person, { approval: "APPROVED" }, person).expect(403);
  expect((await prisma.user.findUnique({ where: { id: person.id } })).approval).toBe("PENDING");

  expect(await listed("waiting")).toContain(person.id);
  expect(await listed("active")).not.toContain(person.id);
  await decide(person, { approval: "APPROVED" }).expect(200);
  await api("get", { student: "/student", teacher: "/teacher", hod: "/department" }[portal], person.cookie).expect(200);
  expect(await listed("waiting")).not.toContain(person.id);
  expect(await listed("active")).toContain(person.id);
});

it("asks for a head of department by the right name", async () => {
  outbox.length = 0;
  const person = await signUp({ name: "Dr. Sana Iqbal", portal: "hod", approved: false });
  expect((await news(admin)).items[0].title).toBe("Dr. Sana Iqbal wants an HOD account");
  expect(await emailsTo(admin.email)).toEqual([expect.objectContaining({ subject: "New HOD account to approve" })]);
  await decide(person, { approval: "APPROVED" }).expect(200);
  expect((await news(person)).items[0].body).toBe("Set up your department to get started");
});

it("tells every admin once, and stops when one of them has decided", async () => {
  outbox.length = 0;
  const person = await signUp({ name: "Hira <b>Yousaf</b>", portal: "student", approved: false });
  for (const who of [admin, second]) {
    const { items, unread } = await news(who);
    expect(items[0]).toMatchObject({ title: "Hira <b>Yousaf</b> wants a student account", body: person.email, link: "/admin/users?status=waiting", readAt: null });
    expect(unread).toBeGreaterThan(0);
    expect(await emailsTo(who.email)).toHaveLength(1);
  }
  // Signing in again while waiting is not news.
  await api("post", "/auth/sign-in/email", null, { email: person.email, password: PASSWORD }).expect(200);
  expect(await emailsTo(admin.email)).toHaveLength(1);

  await decide(person, { approval: "APPROVED" }).expect(200);
  expect((await news(second)).items[0].readAt).not.toBe(null);
  expect(await emailsTo(person.email)).toEqual([expect.objectContaining({ subject: "Your account is approved" })]);
  expect((await news(person)).items).toEqual([expect.objectContaining({ title: "Your account is approved", link: "/student" })]);
  await decide(person, { approval: "APPROVED" }).expect(200);
  expect(await emailsTo(person.email)).toHaveLength(1);
});

it("does not bother admins about addresses that were never confirmed", async () => {
  outbox.length = 0;
  const email = "typo@example.test";
  await api("post", "/auth/sign-up/email", null, { name: "Typo", email, password: PASSWORD, portal: "student" }).expect(200);
  expect(await emailsTo(admin.email)).toEqual([]);
  const { id } = await prisma.user.findUnique({ where: { email } });
  expect(await listed("waiting")).not.toContain(id);
  expect(await listed("unconfirmed")).toContain(id);
});

it("can turn an account down, at first or later, and change its mind", async () => {
  outbox.length = 0;
  const person = await signUp({ portal: "teacher", approved: false });
  await decide(person, { approval: "DISAPPROVED" }).expect(200);
  const refused = await api("get", "/students", person.cookie);
  expect(refused.status).toBe(403);
  expect(refused.body).toMatchObject({ code: "NOT_APPROVED", message: "This account was not approved." });
  expect((await emailsTo(person.email)).at(-1).subject).toBe("Your account was not approved");
  expect(await listed("disapproved")).toContain(person.id);

  // They can still sign in to read that, and to delete the account.
  const again = await api("post", "/auth/sign-in/email", null, { email: person.email, password: PASSWORD }).expect(200);
  await api("get", "/students", cookieFrom(again)).expect(403);

  await decide(person, { approval: "APPROVED" }).expect(200);
  await api("get", "/students", person.cookie).expect(200);
  await decide(person, { approval: "DISAPPROVED" }).expect(200);
  await api("get", "/students", person.cookie).expect(403);
});

it("suspends, restores and deletes, and says what was done in the activity", async () => {
  const person = await signUp();
  await decide(person, { suspended: true }).expect(200);
  await api("get", "/students", person.cookie).expect(401);
  await decide(person, { suspended: false }).expect(200);
  await api("delete", `/admin/users/${person.id}`, admin.cookie).expect(200);
  const actions = (await prisma.activity.findMany({ where: { userId: admin.id } })).map(({ action }) => action);
  for (const action of ["approved", "disapproved", "suspended", "restored", "deleted"]) expect(actions).toContain(`admin.user.${action}`);
});

it("clears the way when someone waiting is made an admin or deleted", async () => {
  const promoted = await signUp({ approved: false });
  await decide(promoted, { role: "admin" }).expect(200);
  await api("get", "/admin/users", promoted.cookie).expect(200);
  await api("patch", `/admin/users/${promoted.id}`, admin.cookie, { role: "teacher" }).expect(200);

  const gone = await signUp({ name: "Gone Soon", approved: false });
  expect((await news(admin)).items[0].title).toContain("Gone Soon");
  await api("delete", `/admin/users/${gone.id}`, admin.cookie).expect(200);
  expect(JSON.stringify(await news(admin))).not.toContain("Gone Soon");
});

it("refuses changes nobody should make", async () => {
  const person = await signUp();
  for (const body of [{ approval: "PENDING" }, { approval: "yes" }, { approval: null }]) await decide(person, body).expect(400);
  await decide(admin, { approval: "DISAPPROVED" }).expect(400);
});

it("shows who is waiting on the admin overview", async () => {
  const person = await signUp({ name: "Waiting Person", portal: "student", approved: false });
  const { data } = (await api("get", "/admin/overview", admin.cookie).expect(200)).body;
  expect(data.waiting.map(({ id }) => id)).toContain(person.id);
  expect(data.newest.map(({ id }) => id)).not.toContain(person.id);
  expect(data.totals.waiting).toBe(data.waiting.length);
});

it("only reaches student accounts that are approved", async () => {
  const { head, teacher, records: { student, subject } } = await seed();
  const waiting = await signUp({ portal: "student", approved: false });
  await api("patch", `/students/${student.id}`, head.cookie, { email: waiting.email }).expect(200);
  await api("put", "/marksheet", teacher.cookie, { subjectId: subject.id, totalMarks: 50, marks: [{ studentId: student.id, marks: 40 }] }).expect(200);
  expect(await prisma.notification.count({ where: { userId: waiting.id } })).toBe(0);
});

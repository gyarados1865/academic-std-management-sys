import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { api, jpeg, resetLimits, seed, signUp, unique, upload } from "./helpers.js";

const session = async (cookie) => (await api("get", "/auth/get-session", cookie)).body.user;
const record = (id) => prisma.student.findUnique({ where: { id }, include: { photo: true } });
const card = { phone: "0300 555 0199", address: "House 4, Street 9, Lahore", idNumber: "T-17" };

let teacher, other, admin;
beforeAll(async () => {
  teacher = await signUp({ name: "Tariq Teacher" });
  other = await signUp({ name: "Omar Other" });
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
});
beforeEach(resetLimits);

describe("your own card", () => {
  it("is saved, changed one field at a time and emptied", async () => {
    await api("patch", "/account/card", teacher.cookie, card).expect(200);
    expect(await session(teacher.cookie)).toMatchObject(card);

    await api("patch", "/account/card", teacher.cookie, { address: "" }).expect(200);
    expect(await session(teacher.cookie)).toMatchObject({ ...card, address: null });
    expect((await session(other.cookie)).phone).toBe(null);
  });

  it("refuses what is not a phone number, and anything that isn't on the card", async () => {
    for (const body of [{}, { phone: "call me" }, { address: "x".repeat(301) }, { idNumber: "1".repeat(41) }, { role: "admin" }]) {
      expect((await api("patch", "/account/card", teacher.cookie, body)).status).toBe(400);
    }
    await api("patch", "/account/card", teacher.cookie, { phone: card.phone, role: "admin", approval: "PENDING", photoId: "x" }).expect(200);
    expect(await session(teacher.cookie)).toMatchObject({ role: "teacher", approval: "APPROVED", photoId: null });
  });

  it("can't be changed through Better Auth's own profile route", async () => {
    await api("post", "/auth/update-user", teacher.cookie, { name: "Tariq Teacher", photoId: "made-up", phone: "<b>" });
    expect(await session(teacher.cookie)).toMatchObject({ photoId: null, phone: card.phone });
  });
});

describe("a profile picture", () => {
  it("is added, replaced and removed in every portal", async () => {
    const student = await signUp({ name: "Sara Student", portal: "student" });
    for (const { cookie } of [teacher, student, admin]) {
      expect((await api("get", "/account/photo", cookie)).status).toBe(404);
      const first = await api("put", "/account/photo", cookie, upload(jpeg(1))).expect(200);
      expect((await session(cookie)).photoId).toBe(first.body.data.photoId);
      const shown = await api("get", `/account/photo?v=${first.body.data.photoId}`, cookie);
      expect(shown.headers["content-type"]).toBe("image/jpeg");
      expect(shown.headers["cache-control"]).toContain("private");
      expect(shown.body.equals(jpeg(1))).toBe(true);

      const second = await api("put", "/account/photo", cookie, upload(jpeg(2))).expect(200);
      expect(second.body.data.photoId).not.toBe(first.body.data.photoId);
      await api("delete", "/account/photo", cookie).expect(200);
      expect((await session(cookie)).photoId).toBe(null);
    }
  });

  it("has to be a small JPEG", async () => {
    const page = Buffer.from(`<svg onload="alert(1)">${" ".repeat(200)}</svg>`);
    for (const photo of [page, jpeg(1, 145 * 1024)]) {
      expect((await api("put", "/account/photo", teacher.cookie, upload(photo))).status).toBe(400);
    }
    expect(await prisma.userPhoto.count({ where: { userId: teacher.id } })).toBe(0);
  });

  it("is shown to its owner and to admins, and goes with the account", async () => {
    const { body } = await api("put", "/account/photo", other.cookie, upload(jpeg(3)));
    const at = `/admin/users/${other.id}/photo?v=${body.data.photoId}`;
    expect((await api("get", at, admin.cookie)).body.equals(jpeg(3))).toBe(true);
    expect((await api("get", at, teacher.cookie)).status).toBe(403);
    expect((await api("get", "/account/photo", teacher.cookie)).status).toBe(404);
    const listed = (await api("get", `/admin/users/${other.id}`, admin.cookie)).body.data;
    expect(listed.photoId).toBe(body.data.photoId);
    // Admins look after accounts, not addresses.
    expect(listed).not.toHaveProperty("address");
    expect(listed).not.toHaveProperty("phone");

    await prisma.user.delete({ where: { id: other.id } });
    expect(await prisma.userPhoto.count({ where: { userId: other.id } })).toBe(0);
  });
});

describe("what a student writes on their card", () => {
  let student, mine, blank, filled;
  const own = { phone: "0300 555 0111", address: "House 1, Karachi" };

  beforeAll(async () => {
    await resetLimits();
    student = await signUp({ name: "Hina Student", portal: "student" });
    mine = await seed(teacher.cookie);
    const add = async (more) =>
      (await api("post", "/students", teacher.cookie, { name: "Hina Student", registrationNumber: unique("R"), gender: "FEMALE", departmentId: mine.department.id, ...more }).expect(201)).body.data.id;
    blank = await add({ email: student.email });
    filled = await add({ email: student.email, phone: "0300 555 0999", address: "What the teacher wrote" });
    await api("put", `/students/${filled}/photo`, teacher.cookie, upload(jpeg(8))).expect(200);
  });

  it("fills in what their teachers left empty, and nothing else", async () => {
    await api("patch", "/account/card", student.cookie, own).expect(200);
    const { body } = await api("put", "/account/photo", student.cookie, upload(jpeg(9))).expect(200);

    expect(await record(blank)).toMatchObject({ ...own, photoId: body.data.photoId });
    expect((await api("get", `/students/${blank}/photo`, teacher.cookie)).body.equals(jpeg(9))).toBe(true);
    expect(await record(filled)).toMatchObject({ phone: "0300 555 0999", address: "What the teacher wrote" });
    expect((await api("get", `/students/${filled}/photo`, teacher.cookie)).body.equals(jpeg(8))).toBe(true);
    // Someone else in the same workspace.
    expect(await record(mine.student.id)).toMatchObject({ phone: null, address: null, photoId: null });
  });

  it("is on their own card too", async () => {
    const { records } = (await api("get", "/student", student.cookie)).body.data;
    expect(records.find(({ id }) => id === blank)).toMatchObject(own);
  });

  it("follows later changes, and leaves when it is taken away", async () => {
    await api("patch", "/account/card", student.cookie, { phone: "0300 555 0222", address: "" }).expect(200);
    await api("put", "/account/photo", student.cookie, upload(jpeg(10))).expect(200);
    expect(await record(blank)).toMatchObject({ phone: "0300 555 0222", address: null });
    expect((await api("get", `/students/${blank}/photo`, teacher.cookie)).body.equals(jpeg(10))).toBe(true);

    await api("delete", "/account/photo", student.cookie).expect(200);
    expect(await record(blank)).toMatchObject({ photoId: null, photo: null });
    expect((await record(filled)).photo).not.toBe(null);
  });

  it("comes along when a teacher accepts them", async () => {
    const newcomer = await signUp({ name: "Bilal Newcomer", portal: "student" });
    await api("patch", "/account/card", newcomer.cookie, own).expect(200);
    await api("put", "/account/photo", newcomer.cookie, upload(jpeg(11))).expect(200);
    await api("put", "/requests/open", teacher.cookie, { subjectIds: [mine.subject.id], open: true }).expect(200);
    await api("post", "/student/requests", newcomer.cookie, { subjectId: mine.subject.id, registrationNumber: unique("R"), gender: "MALE" }).expect(201);
    const [request] = (await api("get", "/requests", teacher.cookie)).body.data;
    const { studentId } = (await api("post", `/requests/${request.id}/accept`, teacher.cookie).expect(200)).body.data;
    expect(await record(studentId)).toMatchObject({ ...own, name: "Bilal Newcomer" });
    expect((await api("get", `/students/${studentId}/photo`, teacher.cookie)).body.equals(jpeg(11))).toBe(true);
  });

  it("stays out of records when the account is a teacher's", async () => {
    const lookalike = (await api("post", "/students", teacher.cookie, { name: "Same Address", registrationNumber: unique("R"), gender: "MALE", departmentId: mine.department.id, email: teacher.email }).expect(201)).body.data.id;
    await api("patch", "/account/card", teacher.cookie, { address: "The teacher's own home" }).expect(200);
    await api("put", "/account/photo", teacher.cookie, upload(jpeg(12))).expect(200);
    expect(await record(lookalike)).toMatchObject({ address: null, photoId: null });
  });
});

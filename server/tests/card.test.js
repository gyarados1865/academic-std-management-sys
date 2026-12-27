import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { api, create, enroll, jpeg, openDepartment, addClass, resetLimits, signUp, unique, upload } from "./helpers.js";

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
    const { head } = await openDepartment({ name: "Hassan Head" });
    for (const { cookie } of [teacher, student, head, admin]) {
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
    // An account is not the place for an address. The record in the department is.
    expect(listed).not.toHaveProperty("address");
    expect(listed).not.toHaveProperty("phone");

    await prisma.user.delete({ where: { id: other.id } });
    expect(await prisma.userPhoto.count({ where: { userId: other.id } })).toBe(0);
  });
});

describe("what people write on their card", () => {
  let head, semester, departmentId, student, mine, filled, other;
  const own = { phone: "0300 555 0111", address: "House 1, Karachi" };

  beforeAll(async () => {
    await resetLimits();
    const opened = await openDepartment();
    head = opened.head;
    departmentId = opened.department.id;
    ({ semester } = await addClass(head.cookie));
    student = await signUp({ name: "Hina Student", portal: "student" });
    mine = (await enroll(head, student, semester.id)).id;
    other = (await enroll(head, await signUp({ name: "Someone Else", portal: "student" }), semester.id)).id;
    // The same person in another department, whose head already filled everything in.
    const second = await openDepartment();
    filled = (
      await prisma.student.create({
        data: { departmentId: second.department.id, name: "Hina Student", registrationNumber: "R-1", gender: "FEMALE", email: student.email, phone: "0300 555 0999", address: "What the head wrote" },
      })
    ).id;
    await api("put", `/students/${filled}/photo`, second.head.cookie, upload(jpeg(8))).expect(200);
  });

  it("fills in what their department left empty, and nothing else", async () => {
    await api("patch", "/account/card", student.cookie, own).expect(200);
    const { body } = await api("put", "/account/photo", student.cookie, upload(jpeg(9))).expect(200);

    expect(await record(mine)).toMatchObject({ ...own, photoId: body.data.photoId });
    expect((await api("get", `/students/${mine}/photo`, head.cookie)).body.equals(jpeg(9))).toBe(true);
    expect(await record(filled)).toMatchObject({ phone: "0300 555 0999", address: "What the head wrote" });
    expect(Buffer.from((await record(filled)).photo.data).equals(jpeg(8))).toBe(true);
    expect(await record(other)).toMatchObject({ phone: null, address: null, photoId: null });
  });

  it("is on their own card too", async () => {
    const { records } = (await api("get", "/student", student.cookie)).body.data;
    expect(records.find(({ id }) => id === mine)).toMatchObject(own);
  });

  it("follows later changes, and leaves when it is taken away", async () => {
    await api("patch", "/account/card", student.cookie, { phone: "0300 555 0222", address: "" }).expect(200);
    await api("put", "/account/photo", student.cookie, upload(jpeg(10))).expect(200);
    expect(await record(mine)).toMatchObject({ phone: "0300 555 0222", address: null });
    expect((await api("get", `/students/${mine}/photo`, head.cookie)).body.equals(jpeg(10))).toBe(true);

    await api("delete", "/account/photo", student.cookie).expect(200);
    expect(await record(mine)).toMatchObject({ photoId: null, photo: null });
    expect((await record(filled)).photo).not.toBe(null);
  });

  it("comes along when a department lets them in, for students and teachers", async () => {
    const newcomer = await signUp({ name: "Bilal Newcomer", portal: "student" });
    const colleague = await signUp({ name: "Kamran Shah", portal: "teacher" });
    for (const { cookie } of [newcomer, colleague]) {
      await api("patch", "/account/card", cookie, own).expect(200);
      await api("put", "/account/photo", cookie, upload(jpeg(11))).expect(200);
    }
    const { id } = await enroll(head, newcomer, semester.id);
    expect(await record(id)).toMatchObject({ ...own, name: "Bilal Newcomer" });
    expect((await api("get", `/students/${id}/photo`, head.cookie)).body.equals(jpeg(11))).toBe(true);

    const request = await create("/teacher/request", colleague.cookie, { departmentId });
    const accepted = (await api("post", `/department/requests/${request.id}/accept`, head.cookie, { number: "K-1" }).expect(200)).body.data;
    expect(await prisma.teacher.findUnique({ where: { id: accepted.id } })).toMatchObject({ ...own, name: "Kamran Shah", employeeId: "K-1" });
    expect((await api("get", `/teachers/${accepted.id}/photo`, head.cookie)).body.equals(jpeg(11))).toBe(true);
  });

  it("stays out of a student's record when the account is a teacher's", async () => {
    const lookalike = (await prisma.student.create({ data: { departmentId, name: "Same Address", registrationNumber: unique("R"), gender: "MALE", email: teacher.email } })).id;
    await api("patch", "/account/card", teacher.cookie, { address: "The teacher's own home" }).expect(200);
    await api("put", "/account/photo", teacher.cookie, upload(jpeg(12))).expect(200);
    expect(await record(lookalike)).toMatchObject({ address: null, photoId: null });
  });
});

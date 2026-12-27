import { beforeAll, beforeEach, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { api, jpeg, openDepartment, resetLimits, seed, signUp, upload } from "./helpers.js";

let alice, bob, admin, student, teacher, nadia, departmentId, path;
beforeAll(async () => {
  const own = await seed();
  alice = own.head;
  nadia = own.teacher;
  departmentId = own.department.id;
  ({ student, teacher } = own.records);
  const other = await openDepartment({ name: "Bob" });
  bob = { ...other.head, departmentId: other.department.id };
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
  path = `/students/${student.id}/photo`;
});
beforeEach(resetLimits);

it("is added, replaced and removed, with a new address each time", async () => {
  expect((await api("get", path, alice.cookie)).status).toBe(404);

  const first = await api("put", path, alice.cookie, upload(jpeg(1)));
  expect(first.status).toBe(200);
  const shown = await api("get", `${path}?v=${first.body.data.photoId}`, alice.cookie);
  expect(shown.headers["content-type"]).toBe("image/jpeg");
  expect(shown.headers["cache-control"]).toContain("private");
  expect(shown.body.equals(jpeg(1))).toBe(true);

  const second = await api("put", path, alice.cookie, upload(jpeg(2)));
  expect(second.body.data.photoId).not.toBe(first.body.data.photoId);
  const old = await api("get", `${path}?v=${first.body.data.photoId}`, alice.cookie);
  expect(old.headers["cache-control"]).toBe("no-store");

  const listed = await api("get", "/students", alice.cookie);
  expect(listed.body.data[0].photoId).toBe(second.body.data.photoId);

  await api("delete", path, alice.cookie).expect(200);
  expect((await api("get", path, alice.cookie)).status).toBe(404);
  expect((await api("get", `/students/${student.id}`, alice.cookie)).body.data.photoId).toBe(null);
});

it("refuses anything but a small JPEG", async () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(500)]);
  const page = Buffer.from(`<svg onload="alert(1)">${" ".repeat(200)}</svg>`);
  for (const photo of [png, page, jpeg(1, 145 * 1024)]) {
    expect((await api("put", path, alice.cookie, upload(photo))).status).toBe(400);
  }
  for (const body of [{}, { image: "" }, { image: "not base64!" }, { image: 5 }]) {
    expect((await api("put", path, alice.cookie, body)).status).toBe(400);
  }
  expect((await api("put", path, alice.cookie, upload(jpeg(1, 400 * 1024)))).status).toBe(413);
  expect(await prisma.studentPhoto.count({ where: { departmentId } })).toBe(0);
});

it("belongs to one department, and an admin can look at it but not change it", async () => {
  const { body } = await api("put", path, alice.cookie, upload(jpeg(3)));
  for (const [{ cookie }, seen, status] of [[bob, 404, 404], [admin, 200, 403]]) {
    expect((await api("get", `${path}?v=${body.data.photoId}`, cookie)).status).toBe(seen);
    expect((await api("put", path, cookie, upload(jpeg(4)))).status).toBe(status);
    expect((await api("delete", path, cookie)).status).toBe(status);
  }
  expect((await api("get", path, alice.cookie)).body.equals(jpeg(3))).toBe(true);
  // Their teacher sees who is who, and leaves the picture alone.
  expect((await api("get", path, nadia.cookie)).body.equals(jpeg(3))).toBe(true);
  expect((await api("put", path, nadia.cookie, upload(jpeg(4)))).status).toBe(403);

  // The database refuses too, whatever the code does.
  await expect(prisma.studentPhoto.create({ data: { studentId: student.id, departmentId: bob.departmentId, data: jpeg(5) } })).rejects.toThrow();
});

it("can't be set through the ordinary student form", async () => {
  await api("patch", `/students/${student.id}`, alice.cookie, { name: "Ayesha Malik", photoId: "made-up" }).expect(200);
  expect((await prisma.student.findUnique({ where: { id: student.id } })).photoId).not.toBe("made-up");
});

it("goes when its student goes", async () => {
  await api("delete", `/students/${student.id}`, alice.cookie).expect(200);
  expect(await prisma.studentPhoto.count({ where: { departmentId } })).toBe(0);
});

it("works the same for the teachers of a department", async () => {
  const at = `/teachers/${teacher.id}/photo`;
  const { body } = await api("put", at, alice.cookie, upload(jpeg(6))).expect(200);
  expect((await api("get", at, alice.cookie)).body.equals(jpeg(6))).toBe(true);
  expect((await api("get", `/teachers/${teacher.id}`, alice.cookie)).body.data.photoId).toBe(body.data.photoId);

  for (const [{ cookie }, seen, status] of [[bob, 404, 404], [admin, 200, 403], [nadia, 403, 403]]) {
    expect((await api("get", at, cookie)).status).toBe(seen);
    expect((await api("put", at, cookie, upload(jpeg(7)))).status).toBe(status);
    expect((await api("delete", at, cookie)).status).toBe(status);
  }
  // The teacher gets it through their own portal.
  expect((await api("get", `/teacher/photo/${teacher.id}`, nadia.cookie)).body.equals(jpeg(6))).toBe(true);
  // A student's id is not a teacher's id.
  expect((await api("put", `/students/${teacher.id}/photo`, alice.cookie, upload(jpeg(7)))).status).toBe(404);

  await api("delete", at, alice.cookie).expect(200);
  expect((await api("get", at, alice.cookie)).status).toBe(404);
});

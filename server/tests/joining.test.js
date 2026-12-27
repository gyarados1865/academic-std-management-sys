import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { addClass, api, create, enroll, openDepartment, resetLimits, seed, signUp, unique } from "./helpers.js";

const data = (response) => response.body.data;
const home = async ({ cookie }) => data(await api("get", "/student", cookie).expect(200));
const programmes = async ({ cookie }) => data(await api("get", "/student/programmes", cookie).expect(200));
const ownRequest = async ({ cookie }) => data(await api("get", "/student/request", cookie).expect(200));
const requestsOf = async ({ cookie }) => data(await api("get", "/department/requests", cookie).expect(200));
const takes = async (studentId) =>
  Object.fromEntries((await prisma.enrollment.findMany({ where: { studentId }, include: { subject: true } })).map(({ subject, status }) => [subject.id, status]));

/** A department with one semester of two subjects, and a student nobody knows yet. */
const start = async () => {
  const { head, department } = await openDepartment();
  const { id: teacherId } = await create("/teachers", head.cookie, { name: "Imran Rafiq", employeeId: unique("E") });
  const { course, semester, subject } = await addClass(head.cookie, { teacherId });
  const second = await create("/subjects", head.cookie, { name: "Networks", code: unique("N").slice(-20), creditHours: 3, semesterId: semester.id });
  const student = await signUp({ name: "Hira Yousaf", portal: "student" });
  await resetLimits();
  const ask = (body = {}) => api("post", "/student/request", student.cookie, { semesterId: semester.id, gender: "FEMALE", ...body });
  const accept = (id, body = {}) => api("post", `/department/requests/${id}/accept`, head.cookie, body);
  return { head, department, course, semester, subject, second, student, ask, accept, teacherId };
};

let admin, stranger;
beforeAll(async () => {
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
  stranger = await signUp({ name: "Hamza", portal: "student" });
});
beforeEach(resetLimits);

describe("a student", () => {
  it("chooses a semester and gets its subjects and teachers, once the head agrees", async () => {
    const { head, department, course, semester, subject, second, student, ask, accept } = await start();
    const found = (await programmes(student)).find(({ id }) => id === department.id);
    expect(found).toMatchObject({ name: department.name, head: "Dr. Sana Iqbal", known: false, courses: [{ id: course.id, semesters: [{ id: semester.id, name: "Semester 1" }] }] });
    expect(found.courses[0].semesters[0].subjects.map(({ id, teacher }) => [id, teacher]).sort()).toEqual([[subject.id, "Imran Rafiq"], [second.id, null]].sort());
    expect(JSON.stringify(found)).not.toContain(head.email);

    const missing = await ask({ gender: "" });
    expect(missing.status).toBe(400);
    expect(missing.body.errors.map(({ field }) => field)).toEqual(["gender"]);
    expect(data(await ask().expect(201))).toMatchObject({ status: "PENDING", department: { id: department.id }, semester: { id: semester.id, course: { id: course.id } } });
    await ask().expect(409);
    expect(await home(student)).toEqual({ records: [], classes: [], days: [] });

    const [request] = await requestsOf(head);
    const year = String(new Date().getUTCFullYear()).slice(2);
    expect(request).toMatchObject({ kind: "student", status: "PENDING", user: { name: "Hira Yousaf", email: student.email }, semester: { id: semester.id }, record: null });
    expect(request.suggestedNumber).toBe(`${course.code.toUpperCase()}-${year}-001`);

    expect((await accept(request.id)).body.errors[0].field).toBe("number");
    const { id } = data(await accept(request.id, { number: request.suggestedNumber }).expect(200));
    expect(await prisma.student.findUnique({ where: { id } })).toMatchObject({
      departmentId: department.id,
      semesterId: semester.id,
      name: "Hira Yousaf",
      email: student.email,
      registrationNumber: request.suggestedNumber,
      gender: "FEMALE",
    });

    const mine = await home(student);
    expect(mine.records).toEqual([expect.objectContaining({ department: department.name, head: "Dr. Sana Iqbal", semester: expect.objectContaining({ id: semester.id }) })]);
    expect(mine.classes.map(({ id: at, status, teacher }) => [at, status, teacher]).sort()).toEqual([[subject.id, "ENROLLED", "Imran Rafiq"], [second.id, "ENROLLED", null]].sort());
    expect(await requestsOf(head)).toEqual([]);
    expect(await ownRequest(student)).toBe(null);
    await accept(request.id, { number: "AGAIN" }).expect(404);
    await ask().expect(409);
  });

  it("only sees semesters that are open, in departments with a head", async () => {
    const { head, department, semester, student, ask } = await start();
    const open = async () => (await programmes(student)).some(({ id }) => id === department.id);
    const change = (body) => api("patch", `/semesters/${semester.id}`, head.cookie, body).expect(200);
    expect(await open()).toBe(true);

    for (const [close, reopen] of [[{ openToRequests: false }, { openToRequests: true }], [{ status: "COMPLETED" }, { status: "UPCOMING" }]]) {
      await change(close);
      expect(await open()).toBe(false);
      await ask().expect(404);
      await change(reopen);
      expect(await open()).toBe(true);
    }

    await prisma.user.update({ where: { id: head.id }, data: { suspendedAt: new Date() } });
    expect(await open()).toBe(false);
    await ask().expect(404);
  });

  it("can withdraw, and ask for something else after a no", async () => {
    const { head, course, semester, student, ask, accept } = await start();
    const next = await create("/semesters", head.cookie, { name: "Semester 2", number: 2, status: "ACTIVE", courseId: course.id });
    await ask().expect(201);
    await api("delete", "/student/request", stranger.cookie).expect(404);
    await api("delete", "/student/request", student.cookie).expect(200);
    expect(await requestsOf(head)).toEqual([]);

    const { id } = data(await ask().expect(201));
    await api("post", `/department/requests/${id}/decline`, head.cookie).expect(200);
    expect(await ownRequest(student)).toMatchObject({ status: "DECLINED", semester: { id: semester.id } });
    await ask().expect(409);
    await api("delete", "/student/request", student.cookie).expect(404);

    await ask({ semesterId: next.id }).expect(201);
    const [second] = await requestsOf(head);
    expect(second.semester.id).toBe(next.id);
    await api("post", `/department/requests/${second.id}/decline`, head.cookie).expect(200);
    // The head changes their mind.
    await accept(second.id, { number: unique("R") }).expect(200);
    expect((await home(student)).records[0].semester.id).toBe(next.id);
  });

  it("is matched to the record that already holds their address, or this number and no address", async () => {
    const { head, department, semester, student, ask, accept } = await start();
    const old = await prisma.student.create({ data: { departmentId: department.id, name: "H. Yousaf", registrationNumber: "OLD-7", gender: "FEMALE" } });
    const other = await prisma.student.create({ data: { departmentId: department.id, name: "Someone Else", registrationNumber: "OLD-8", gender: "MALE", email: "else@example.test" } });

    const { id } = data(await ask().expect(201));
    const taken = await accept(id, { number: "OLD-8" });
    expect(taken.status).toBe(409);
    expect(taken.body.errors[0].message).toBe("Belongs to Someone Else");
    expect(data(await accept(id, { number: "OLD-7" }).expect(200)).id).toBe(old.id);
    expect(await prisma.student.findUnique({ where: { id: old.id } })).toMatchObject({ name: "H. Yousaf", email: student.email, semesterId: semester.id });
    expect((await prisma.student.findUnique({ where: { id: other.id } })).email).toBe("else@example.test");

    // Known now, so neither the number nor the gender is asked again.
    const next = await create("/semesters", head.cookie, { name: "Semester 2", number: 2, courseId: semester.courseId });
    expect((await programmes(student)).find((row) => row.id === department.id).known).toBe(true);
    await api("post", "/student/request", student.cookie, { semesterId: next.id }).expect(201);
    const [again] = await requestsOf(head);
    expect(again).toMatchObject({ record: { id: old.id, number: "OLD-7", semester: "Semester 1" }, suggestedNumber: null });
    await accept(again.id).expect(200);
    expect((await prisma.student.findUnique({ where: { id: old.id } })).semesterId).toBe(next.id);
  });

  it("gets a number after the highest one, even when several are waiting", async () => {
    const { head, department, course, semester, ask } = await start();
    const prefix = `${course.code.toUpperCase()}-${String(new Date().getUTCFullYear()).slice(2)}-`;
    await prisma.student.create({ data: { departmentId: department.id, name: "Number Nine", registrationNumber: `${prefix}009`, gender: "MALE" } });
    await ask().expect(201);
    await api("post", "/student/request", stranger.cookie, { semesterId: semester.id, gender: "MALE" }).expect(201);
    expect((await requestsOf(head)).map(({ suggestedNumber }) => suggestedNumber)).toEqual([`${prefix}010`, `${prefix}011`]);
    await api("delete", "/student/request", stranger.cookie).expect(200);
  });

  it("is let in by that department's head and nobody else", async () => {
    const { ask, semester } = await start();
    const other = await openDepartment();
    const { id } = data(await ask().expect(201));
    expect(await requestsOf(other.head)).toEqual([]);
    for (const [who, status] of [[other.head, 404], [admin, 403], [stranger, 403]]) {
      await api("post", `/department/requests/${id}/accept`, who.cookie, { number: "X1" }).expect(status);
      await api("post", `/department/requests/${id}/decline`, who.cookie).expect(status);
    }
    expect((await prisma.joinRequest.findUnique({ where: { id } })).status).toBe("PENDING");
    // The database refuses a request that names one department's semester under another.
    await expect(prisma.joinRequest.create({ data: { userId: stranger.id, departmentId: other.department.id, semesterId: semester.id } })).rejects.toThrow();
  });

  it("can only ask so many times a day", async () => {
    const { student } = await start();
    const ask = () => api("post", "/student/request", student.cookie, { semesterId: "nope" });
    for (let count = 0; count < 20; count += 1) await ask().expect(404);
    await ask().expect(429);
  });

  it("takes the request along when the account is deleted", async () => {
    const { head, student, ask } = await start();
    await ask().expect(201);
    await api("delete", `/admin/users/${student.id}`, admin.cookie).expect(200);
    expect(await requestsOf(head)).toEqual([]);
  });
});

describe("subjects follow the semester", () => {
  let there, record;
  beforeAll(async () => {
    await resetLimits();
    there = await start();
    record = await enroll(there.head, there.student, there.semester.id);
  });
  const change = (path, body) => api("patch", path, there.head.cookie, body).expect(200);

  it("when a subject is added", async () => {
    const extra = await create("/subjects", there.head.cookie, { name: "Extra", code: unique("X").slice(-20), creditHours: 1, semesterId: there.semester.id });
    expect((await takes(record.id))[extra.id]).toBe("ENROLLED");
    // Not taught yet, so it can still move. The student stops taking it.
    const next = await create("/semesters", there.head.cookie, { name: "Semester 2", number: 2, courseId: there.course.id });
    await change(`/subjects/${extra.id}`, { semesterId: next.id });
    expect((await takes(record.id))[extra.id]).toBe(undefined);
    there.next = next;
    there.extra = extra;
  });

  it("when a semester ends, and when it turns out not to have", async () => {
    await change(`/enrollments/${(await prisma.enrollment.findFirst({ where: { studentId: record.id, subjectId: there.second.id } })).id}`, { status: "DROPPED" });
    await change(`/semesters/${there.semester.id}`, { status: "COMPLETED" });
    expect(await takes(record.id)).toEqual({ [there.subject.id]: "COMPLETED", [there.second.id]: "DROPPED" });
    await change(`/semesters/${there.semester.id}`, { status: "ACTIVE" });
    expect(await takes(record.id)).toEqual({ [there.subject.id]: "ENROLLED", [there.second.id]: "DROPPED" });
  });

  it("when the student moves on: marked classes stay as completed, the others go", async () => {
    await change(`/enrollments/${(await prisma.enrollment.findFirst({ where: { studentId: record.id, subjectId: there.second.id } })).id}`, { status: "ENROLLED" });
    await prisma.attendance.create({ data: { departmentId: there.department.id, studentId: record.id, subjectId: there.subject.id, date: new Date("2026-09-01"), status: "PRESENT" } });
    const moved = await change(`/subjects/${there.subject.id}`, { name: "Databases" });
    expect(moved.body.data.semesterId).toBe(there.semester.id);
    const stuck = await api("patch", `/subjects/${there.subject.id}`, there.head.cookie, { semesterId: there.next.id });
    expect(stuck.status).toBe(409);
    expect(stuck.body.errors[0].field).toBe("semesterId");

    await change(`/students/${record.id}`, { semesterId: there.next.id });
    expect(await takes(record.id)).toEqual({ [there.subject.id]: "COMPLETED", [there.extra.id]: "ENROLLED" });
    await change(`/students/${record.id}`, { semesterId: there.semester.id });
    expect(await takes(record.id)).toEqual({ [there.subject.id]: "ENROLLED", [there.second.id]: "ENROLLED" });
  });

  it("but not for someone who has left", async () => {
    await change(`/students/${record.id}`, { isActive: false });
    const late = await create("/subjects", there.head.cookie, { name: "Late", code: unique("L").slice(-20), creditHours: 1, semesterId: there.semester.id });
    expect((await takes(record.id))[late.id]).toBe(undefined);
    const register = data(await api("get", `/register?subjectId=${there.subject.id}&date=2026-09-02`, there.head.cookie));
    expect(register.students).toEqual([]);
    await change(`/students/${record.id}`, { isActive: true });
    expect((await takes(record.id))[late.id]).toBe("ENROLLED");
  });
});

describe("a teacher", () => {
  const state = async ({ cookie }) => data(await api("get", "/teacher", cookie).expect(200));

  it("asks to join a department, and gets a staff number and subjects from its head", async () => {
    const { head, department, subject } = await start();
    const teacher = await signUp({ name: "Kamran Shah", portal: "teacher" });
    expect(await state(teacher)).toEqual({ records: [], request: null });
    expect(data(await api("get", "/subjects", teacher.cookie))).toEqual([]);
    expect(data(await api("get", "/teacher/departments", teacher.cookie))).toContainEqual({ id: department.id, name: department.name, code: department.code, description: null, head: "Dr. Sana Iqbal" });

    const ask = () => api("post", "/teacher/request", teacher.cookie, { departmentId: department.id });
    await ask().expect(201);
    await ask().expect(409);
    await api("delete", "/teacher/request", teacher.cookie).expect(200);
    const { id } = data(await ask().expect(201));
    expect((await state(teacher)).request).toMatchObject({ status: "PENDING", department: { id: department.id }, semester: null });

    const [request] = await requestsOf(head);
    expect(request).toMatchObject({ id, kind: "teacher", semester: null, record: null, suggestedNumber: `${department.code.toUpperCase()}-T-001` });
    const accepted = data(await api("post", `/department/requests/${id}/accept`, head.cookie, { number: request.suggestedNumber }).expect(200));
    expect(await state(teacher)).toMatchObject({ request: null, records: [{ id: accepted.id, employeeId: request.suggestedNumber, department: { id: department.id, head: "Dr. Sana Iqbal" } }] });
    await ask().expect(409);

    await api("patch", `/subjects/${subject.id}`, head.cookie, { teacherId: accepted.id }).expect(200);
    expect(data(await api("get", "/subjects", teacher.cookie)).map((row) => row.id)).toEqual([subject.id]);
  });

  it("can teach in two departments, each with its own students", async () => {
    const [first, second] = [await seed(), await openDepartment()];
    const { id } = await create("/teachers", second.head.cookie, { name: "Nadia Aslam", employeeId: "V-1", email: first.teacher.email });
    const visiting = await addClass(second.head.cookie, { teacherId: id });
    const { departments, subjects } = data(await api("get", "/options", first.teacher.cookie));
    expect(departments.map((row) => row.id)).toEqual([first.department.id, second.department.id]);
    expect(subjects.map((row) => row.id).sort()).toEqual([first.records.subject.id, visiting.subject.id].sort());
    expect(data(await api("get", "/subjects", second.head.cookie)).map((row) => row.id)).toEqual([visiting.subject.id]);
  });
});

describe("the head of a department", () => {
  const appoint = (department, headId) => api("patch", `/admin/departments/${department.id}`, admin.cookie, { headId });
  const listed = async () => data(await api("get", "/admin/departments", admin.cookie).expect(200));
  const roleOf = async ({ id }) => (await prisma.user.findUnique({ where: { id } })).role;

  it("is a teacher an admin gave the department, and nobody else", async () => {
    const teacher = await signUp({ name: "Dr. Asma Rauf", portal: "teacher" });
    await api("get", "/courses", teacher.cookie).expect(403);
    const body = { name: unique("Physics"), code: unique("P").slice(-20).toUpperCase() };
    for (const { cookie } of [teacher, stranger]) await api("post", "/admin/departments", cookie, { ...body, headId: teacher.id }).expect(403);
    await api("patch", `/admin/users/${teacher.id}`, admin.cookie, { role: "hod" }).expect(400);

    expect((await listed()).teachers.map(({ id }) => id)).toContain(teacher.id);
    const missing = await api("post", "/admin/departments", admin.cookie, {});
    expect(missing.body.errors.map(({ field }) => field)).toEqual(["name", "code"]);
    const department = await create("/admin/departments", admin.cookie, { ...body, headId: teacher.id });
    expect(department).toMatchObject({ ...body, head: { id: teacher.id }, totals: { students: 0, teachers: 0 } });
    for (const [field, twin] of [["code", { name: unique("Other"), code: body.code.toLowerCase() }], ["name", { name: body.name.toUpperCase(), code: unique("O").slice(-20) }]]) {
      const refused = await api("post", "/admin/departments", admin.cookie, twin).expect(409);
      expect(refused.body.errors[0].field).toBe(field);
      const { id } = await create("/admin/departments", admin.cookie, { name: unique("Free"), code: unique("F").slice(-20) });
      await api("patch", `/admin/departments/${id}`, admin.cookie, { [field]: twin[field] }).expect(409);
    }
    await api("patch", `/admin/departments/${department.id}`, admin.cookie, { name: body.name }).expect(200);

    // The same account, still signed in, now runs it.
    expect(await roleOf(teacher)).toBe("hod");
    expect(data(await api("get", "/department", teacher.cookie).expect(200))).toMatchObject({ ...body, minimumAttendance: 75, _count: { students: 0, joinRequests: 0 } });
    const { semester, subject } = await addClass(teacher.cookie);
    expect(data(await api("get", "/subjects", teacher.cookie))).toEqual([expect.objectContaining({ id: subject.id, semesterId: semester.id })]);
    expect((await listed()).teachers.map(({ id }) => id)).not.toContain(teacher.id);
  });

  it("has to be an approved teacher without a department", async () => {
    const { department } = await start();
    const { head: busy } = await openDepartment();
    const waiting = await signUp({ portal: "teacher", approved: false });
    const suspended = await signUp({ portal: "teacher" });
    await api("patch", `/admin/users/${suspended.id}`, admin.cookie, { suspended: true }).expect(200);
    for (const { id } of [stranger, admin, busy, waiting, suspended, { id: "nobody" }]) {
      const refused = await appoint(department, id).expect(409);
      expect(refused.body.errors[0].field).toBe("headId");
    }
    await api("patch", `/admin/departments/${department.id}`, admin.cookie, {}).expect(400);
    expect((await listed()).departments.find(({ id }) => id === department.id)).toMatchObject({ head: { name: "Dr. Sana Iqbal" }, totals: { courses: 1, subjects: 2, students: 0, teachers: 1 } });

    // One that couldn't get its head isn't left behind half finished.
    const name = unique("Ghost");
    await api("post", "/admin/departments", admin.cookie, { name, code: unique("G").slice(-20), headId: busy.id }).expect(409);
    expect(await prisma.department.count({ where: { name } })).toBe(0);
  });

  it("goes back to being a teacher when someone else takes over", async () => {
    const { head, department, student, ask } = await start();
    const heir = await signUp({ name: "New Head", portal: "teacher" });
    await create("/teacher/request", heir.cookie, { departmentId: department.id });

    await appoint(department, heir.id).expect(200);
    expect([await roleOf(head), await roleOf(heir)]).toEqual(["teacher", "hod"]);
    await api("get", "/courses", head.cookie).expect(403);
    expect(data(await api("get", "/subjects", heir.cookie))).toHaveLength(2);
    // They no longer wait to be let in.
    expect(await requestsOf(heir)).toEqual([]);
    await ask().expect(201);

    await appoint(department, null).expect(200);
    expect(await roleOf(heir)).toBe("teacher");
    expect((await programmes(student)).some(({ id }) => id === department.id)).toBe(false);
    await appoint(department, head.id).expect(200);
    await api("patch", `/admin/users/${head.id}`, admin.cookie, { role: "teacher" }).expect(200);
    expect(await prisma.department.findUnique({ where: { id: department.id } })).toMatchObject({ headId: null });
  });

  it("is one person, even when admins choose at the same moment", async () => {
    const [first, second] = [(await openDepartment()).department, (await openDepartment()).department];
    const [one, two] = [await signUp({ portal: "teacher" }), await signUp({ portal: "teacher" })];
    // The same teacher for two departments, and two teachers for the same one.
    expect((await Promise.all([appoint(first, one.id), appoint(second, one.id)])).map(({ status }) => status).sort()).toEqual([200, 409]);
    await Promise.all([appoint(first, two.id), appoint(first, null)]);
    const heads = (await prisma.department.findMany({ where: { headId: { not: null } }, select: { headId: true } })).map(({ headId }) => headId).sort();
    expect((await prisma.user.findMany({ where: { role: "hod" }, select: { id: true } })).map(({ id }) => id).sort()).toEqual(heads);
  });

  it("marks the subjects they teach themselves, and no others", async () => {
    const { head, department, records } = await seed();
    const { id: teacherId } = await create("/teachers", head.cookie, { name: "Dr. Sana Iqbal", employeeId: unique("E"), email: head.email });
    const { subject: own } = await addClass(head.cookie, { teacherId });
    await create("/department/enroll", head.cookie, { subjectId: own.id, studentIds: [records.student.id] });
    expect(data(await api("get", "/teacher", head.cookie).expect(200)).records).toEqual([expect.objectContaining({ id: teacherId, department: expect.objectContaining({ id: department.id }) })]);
    expect(Object.fromEntries(data(await api("get", "/options", head.cookie)).subjects.map(({ id, mine }) => [id, mine]))).toEqual({ [own.id]: true, [records.subject.id]: false });

    for (const [subject, canMark, status] of [[own, true, 200], [records.subject, false, 404]]) {
      const about = { subjectId: subject.id };
      expect(data(await api("get", `/register?subjectId=${subject.id}&date=2026-09-01`, head.cookie).expect(200)).canMark).toBe(canMark);
      expect(data(await api("get", `/marksheet?subjectId=${subject.id}`, head.cookie).expect(200)).canMark).toBe(canMark);
      await api("put", "/register", head.cookie, { ...about, date: "2026-09-01", marks: [{ studentId: records.student.id, status: "LATE" }] }).expect(status);
      await api("put", "/marksheet", head.cookie, { ...about, totalMarks: 50, marks: [{ studentId: records.student.id, marks: 40 }] }).expect(status);
    }
    expect((await prisma.attendance.findUnique({ where: { id: records.attendance.id } })).status).toBe("PRESENT");
  });
});

it("only lets an admin delete a department that is empty, and its head teaches again", async () => {
  const { department } = await start();
  await api("delete", `/admin/departments/${department.id}`, admin.cookie).expect(409);
  const empty = await openDepartment();
  await api("delete", `/admin/departments/${empty.department.id}`, admin.cookie).expect(200);
  await api("delete", `/admin/departments/${empty.department.id}`, admin.cookie).expect(404);
  expect(await prisma.user.findUnique({ where: { id: empty.head.id } })).toMatchObject({ role: "teacher" });
});

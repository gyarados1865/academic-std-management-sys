import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../src/app.js";
import prisma from "../src/lib/prisma.js";
import { resources } from "../src/resources/index.js";
import { api, create, openDepartment, resetLimits, seed, signUp, unique } from "./helpers.js";

let head, teacher, department, records;

beforeAll(async () => {
  ({ head, teacher, department, records } = await seed());
});
beforeEach(resetLimits);

describe("errors are JSON", () => {
  it("for broken JSON", async () => {
    const response = await request(app).post("/api/courses").set("Cookie", head.cookie).set("Content-Type", "application/json").send("{oops");
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("INVALID_JSON");
  });

  it("for unknown routes and malformed URLs", async () => {
    expect((await api("get", "/nope", head.cookie)).body.code).toBe("ROUTE_NOT_FOUND");
    expect((await request(app).get("/elsewhere")).body.code).toBe("ROUTE_NOT_FOUND");
    const response = await api("get", "/students/%E0%A4%A", head.cookie);
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("for missing records, on every verb", async () => {
    for (const [method, body] of [["get"], ["patch", { name: "Physics" }], ["delete"]]) {
      const response = await api(method, "/courses/missing", head.cookie, body);
      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Course not found.");
    }
  });
});

describe("a head of department", () => {
  it("changes how it works, but not what it's called or who runs it", async () => {
    await api("patch", "/department", head.cookie, { description: "Software and data", minimumAttendance: 80 }).expect(200);
    expect((await api("get", "/department", head.cookie)).body.data).toMatchObject({ code: department.code, description: "Software and data", minimumAttendance: 80 });
    for (const body of [{}, { minimumAttendance: 500 }, { headId: teacher.id }, { name: "Mine" }, { code: "MINE" }]) await api("patch", "/department", head.cookie, body).expect(400);
    await api("patch", "/department", head.cookie, { minimumAttendance: 75 }).expect(200);
  });
});

describe("validation", () => {
  it("reports every bad field at once", async () => {
    const response = await api("post", "/courses", head.cookie, { name: "X", durationYears: 0 });
    expect(response.status).toBe(400);
    expect(response.body.errors.map(({ field }) => field).sort()).toEqual(["code", "durationYears", "name", "totalSemesters"]);
  });

  it("checks updates as strictly as creates", async () => {
    const path = `/courses/${records.course.id}`;
    expect((await api("put", path, head.cookie, { totalSemesters: -1 })).status).toBe(400);
    expect((await api("put", path, head.cookie, {})).status).toBe(400);
    expect((await api("put", path, head.cookie, { name: unique("Renamed") })).status).toBe(200);
  });

  it("names the field when a value is already taken, inside one department only", async () => {
    const body = { name: "Nadia Again", employeeId: unique("E"), email: teacher.email };
    const response = await api("post", "/teachers", head.cookie, body);
    expect(response.status).toBe(409);
    expect(response.body.errors[0].field).toBe("email");

    const other = await openDepartment();
    await create("/teachers", other.head.cookie, body);
    const { name, code } = records.course;
    await create("/courses", other.head.cookie, { name, code, durationYears: 4, totalSemesters: 8 });
  });

  it("refuses to delete what is still in use", async () => {
    for (const path of [`/courses/${records.course.id}`, `/semesters/${records.semester.id}`]) {
      const response = await api("delete", path, head.cookie);
      expect(response.status).toBe(409);
      expect(response.body.code).toBe("IN_USE");
    }
  });

  it("keeps semester numbers within the course", async () => {
    const response = await api("post", "/semesters", head.cookie, { name: "Semester 9", number: 9, courseId: records.course.id });
    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe("number");
  });

  it("works out the grade, and again when the marks change", async () => {
    expect(records.result.grade).toBe("A");
    const path = `/results/${records.result.id}`;
    expect((await api("patch", path, teacher.cookie, { marks: 40 })).body.data.grade).toBe("F");
    expect((await api("patch", path, teacher.cookie, { marks: 101 })).status).toBe(400);
    expect((await api("patch", path, teacher.cookie, { marks: 40, grade: "D" })).body.data.grade).toBe("D");
  });

  it("rejects image addresses that are not https", async () => {
    const path = `/students/${records.student.id}`;
    expect((await api("patch", path, head.cookie, { profileImage: "javascript:alert(1)" })).status).toBe(400);
    expect((await api("patch", path, head.cookie, { phone: "" })).body.data).toMatchObject({ phone: null });
  });
});

describe("lists", () => {
  it("search, filter, sort and page", async () => {
    const found = await api("get", `/students?search=ayesha&semesterId=${records.semester.id}&subjectId=${records.subject.id}`, head.cookie);
    expect(found.body.pagination.total).toBe(1);
    expect(found.body.data[0]).toMatchObject({ semester: { name: "Semester 1" }, _count: { enrollments: 1 } });
    expect((await api("get", "/students?search=nobody", head.cookie)).body.data).toEqual([]);
    expect((await api("get", "/students?gender=&sortBy=name&sortOrder=asc", head.cookie)).status).toBe(200);
    for (const path of ["enrollments", "attendances", "results"]) {
      expect((await api("get", `/${path}?sortBy=student&search=ayesha`, head.cookie)).body.pagination.total).toBe(1);
    }
  });

  it("treat wildcard characters as text", async () => {
    expect((await api("get", "/teachers?search=%25", head.cookie)).body.pagination.total).toBe(0);
    const { id } = await create("/teachers", head.cookie, { name: "Fifty_50% Off", employeeId: "W_1" });
    for (const search of ["_50%25", "W_1"]) {
      expect((await api("get", `/teachers?search=${search}`, head.cookie)).body.data.map((row) => row.id)).toEqual([id]);
    }
    await api("delete", `/teachers/${id}`, head.cookie).expect(200);
  });

  it("reject bad paging and unknown sort fields", async () => {
    for (const query of ["limit=5000", "page=0", "sortBy=departmentId", "gender=ROBOT"]) {
      expect((await api("get", `/students?${query}`, head.cookie)).status, query).toBe(400);
    }
  });
});

describe("a term with sample data", () => {
  let hod, imran, options;

  beforeAll(async () => {
    ({ head: hod } = await openDepartment({ name: "Sample Head" }));
    await api("post", "/department/sample-data", hod.cookie).expect(201);
    options = (await api("get", "/options", hod.cookie)).body.data;
    // A teacher account takes over one of the sample teachers.
    imran = await signUp({ name: "Imran Rafiq", portal: "teacher" });
    const { id } = options.teachers.find(({ name }) => name === "Imran Rafiq");
    await api("patch", `/teachers/${id}`, hod.cookie, { email: imran.email }).expect(200);
  });

  const day = (offset) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);
  const analytics = async (query = "", { cookie } = hod) => (await api("get", `/analytics?from=${day(75)}&to=${day(0)}${query}`, cookie).expect(200)).body.data;
  const subject = (code) => options.subjects.find((row) => row.code === code).id;

  it("is only offered to an empty department", async () => {
    expect((await api("post", "/department/sample-data", hod.cookie)).status).toBe(409);
  });

  it("lets a teacher mark a class, then correct it", async () => {
    const subjectId = subject("CS-303");
    const path = `/register?subjectId=${subjectId}&date=${day(0)}`;
    const before = (await api("get", path, imran.cookie)).body.data;
    expect(before.students).toHaveLength(14);
    expect(before.days).toHaveLength(12);
    expect(before.students[0].classes).toBeGreaterThan(10);

    const save = (status) =>
      api("put", "/register", imran.cookie, { subjectId, date: day(0), marks: before.students.map(({ id }) => ({ studentId: id, status })) });
    await save("PRESENT").expect(200);
    await save("LATE").expect(200);

    const after = (await api("get", path, hod.cookie)).body.data;
    expect(after.students.every(({ marks }) => marks[day(0)] === "LATE")).toBe(true);
    expect(after.students[0].classes).toBe(before.students[0].classes);
  });

  it("refuses future dates and repeated students", async () => {
    const subjectId = subject("CS-303");
    const { students } = (await api("get", `/register?subjectId=${subjectId}&date=2026-01-05`, imran.cookie)).body.data;
    const mark = { studentId: students[0].id, status: "PRESENT" };
    expect((await api("put", "/register", imran.cookie, { subjectId, date: "2099-01-01", marks: [mark] })).status).toBe(400);
    expect((await api("put", "/register", imran.cookie, { subjectId, date: "2026-01-05", marks: [mark, mark] })).status).toBe(400);
  });

  it("enters marks for a class, then corrects them", async () => {
    const subjectId = subject("CS-305");
    const sheet = (await api("get", `/marksheet?subjectId=${subjectId}`, imran.cookie)).body.data;
    expect(sheet.students.every(({ result }) => result === null)).toBe(true);

    const save = (marks) =>
      api("put", "/marksheet", imran.cookie, { subjectId, totalMarks: 50, marks: sheet.students.map(({ id }) => ({ studentId: id, marks })) });
    await save(45).expect(200);
    await save(30).expect(200);
    expect((await save(51)).status).toBe(400);

    const after = (await api("get", `/marksheet?subjectId=${subjectId}`, imran.cookie)).body.data;
    expect(after.totalMarks).toBe(50);
    expect(after.students[0].result).toMatchObject({ marks: 30, grade: "C" });
  });

  it("adds up, for the department, a semester and a teacher", async () => {
    const all = await analytics();
    const parts = await Promise.all(options.subjects.map(({ id }) => analytics(`&subjectId=${id}`)));
    const sum = (pick, list = parts) => list.reduce((total, part) => total + pick(part), 0);

    expect(all.attendance.total).toBe(sum((part) => part.attendance.total));
    expect(all.results.total).toBe(sum((part) => part.results.total));
    expect(all.attendance.trend.reduce((total, week) => total + week.total, 0)).toBe(all.attendance.total);
    expect(all.results.grades.reduce((total, { count }) => total + count, 0)).toBe(all.results.total);
    expect(all.counts).toMatchObject({ students: 20, teachers: 3, classes: 4, markedToday: 1 });
    expect(all.classes.find(({ code }) => code === "CS-303")).toMatchObject({ teacher: "Imran Rafiq", students: 14, marked: 14 });
    expect(all.attendance.belowMinimum.students.every(({ rate }) => rate < 75)).toBe(true);
    expect(all.attendance.belowMinimum.students[0].recent.length).toBeLessThanOrEqual(12);

    // Every way of grouping the same marks comes to the same total.
    for (const kind of ["subjects", "courses", "teachers"]) {
      expect([kind, all.compare[kind].reduce((total, { marks }) => total + marks, 0)]).toEqual([kind, all.attendance.total]);
      expect([kind, all.compare[kind].reduce((total, { results }) => total + results, 0)]).toEqual([kind, all.results.total]);
    }
    expect(all.compare).not.toHaveProperty("departments");
    expect(all.compare.subjects.find(({ code }) => code === "CS-303")).toMatchObject({ students: 14, subjects: 1, marks: parts[options.subjects.findIndex(({ code }) => code === "CS-303")].attendance.total });
    expect(all.attendance.weekdays.reduce((total, { total: count }) => total + count, 0)).toBe(all.attendance.total);
    expect(all.attendance.trend.reduce((total, { absent }) => total + absent, 0)).toBe(all.attendance.absent);
    expect(all.attendance.bands.map(({ from }) => from)).toEqual([90, 75, 60, 0]);
    expect(all.attendance.bands.filter(({ from }) => from < 75).reduce((total, { students }) => total + students, 0)).toBe(all.attendance.belowMinimum.total);
    expect(all.results.top.map(({ average }) => average)).toEqual(all.results.top.map(({ average }) => average).sort((a, b) => b - a));
    expect(all.results.failing.students.every(({ failed }) => failed > 0)).toBe(true);
    expect(all.results.failing.total > 0).toBe(all.results.grades.find(({ grade }) => grade === "F").count > 0);

    const semesters = await Promise.all(options.semesters.map(({ id }) => analytics(`&semesterId=${id}`)));
    expect(sum((part) => part.attendance.total, semesters)).toBe(all.attendance.total);

    const own = await analytics("", imran);
    const his = parts.filter((_, index) => ["CS-303", "CS-305"].includes(options.subjects[index].code));
    expect(own.attendance.total).toBe(sum((part) => part.attendance.total, his));
    expect(own.results.total).toBe(sum((part) => part.results.total, his));
    expect(own.counts).toMatchObject({ students: 14, classes: 2 });
    expect(own.classes.map(({ code }) => code)).toEqual(["CS-303", "CS-305"]);
  });

  it("follows the department's own minimum attendance", async () => {
    await api("patch", "/department", hod.cookie, { minimumAttendance: 100 }).expect(200);
    for (const who of [hod, imran]) {
      const strict = await analytics("", who);
      expect(strict.minimumAttendance).toBe(100);
      expect(strict.attendance.belowMinimum.total).toBeGreaterThan(8);
    }
  });

  it("keeps a teacher's subjects when the teacher is removed", async () => {
    const { id } = options.teachers.find(({ name }) => name === "Imran Rafiq");
    await api("delete", `/teachers/${id}`, hod.cookie).expect(200);
    const subjects = (await api("get", "/subjects?search=CS-303", hod.cookie)).body.data;
    expect(subjects[0].teacher).toBeNull();
    expect((await api("get", "/subjects", imran.cookie)).body.data).toEqual([]);
  });

  it("exports everything, then clears it, and keeps the department", async () => {
    const file = await api("get", "/department/export", hod.cookie);
    expect(file.headers["content-disposition"]).toMatch(/sms-export-.*\.json/);
    expect(file.body.student).toHaveLength(20);
    expect(file.body.department.minimumAttendance).toBe(100);
    expect((await api("post", "/department/clear", hod.cookie, {})).status).toBe(400);
    await api("post", "/department/clear", hod.cookie, { confirm: "DELETE" }).expect(200);
    expect((await api("get", "/students", hod.cookie)).body.pagination.total).toBe(0);
    expect((await api("get", "/department", hod.cookie)).body.data).toMatchObject({ _count: { teachers: 0, courses: 0, semesters: 0, subjects: 0 } });
  });
});

it("outlives its head, with every record", async () => {
  const { head: leaving, department: left, records: kept } = await seed();
  await prisma.user.delete({ where: { id: leaving.id } });
  expect(await prisma.department.findUnique({ where: { id: left.id } })).toMatchObject({ headId: null });
  expect(await prisma.result.count({ where: { id: kept.result.id } })).toBe(1);
});

it("limits how fast one account can write", async () => {
  const { head: busy } = await openDepartment();
  await resetLimits();
  const responses = await Promise.all(Array.from({ length: 130 }, () => api("delete", "/students/none", busy.cookie)));
  expect(responses.filter(({ status }) => status === 429)).toHaveLength(10);
});

it("serves API docs that cover every resource", async () => {
  const response = await request(app).get("/api/docs/swagger-ui-init.js");
  for (const path of [...Object.keys(resources).map((name) => `${name}/{id}`), "register", "marksheet", "department", "teacher/request", "student/request", "admin/users", "admin/departments"]) {
    expect(response.text).toContain(`"/api/${path}"`);
  }
});

it("sends security headers", async () => {
  const { headers } = await api("get", "/health");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["cache-control"]).toBe("no-store");
  expect(headers["x-powered-by"]).toBeUndefined();
});

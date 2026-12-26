import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../src/app.js";
import { resources } from "../src/resources/index.js";
import { api, resetLimits, seed, signUp, unique } from "./helpers.js";

let cookie, data;

beforeAll(async () => {
  ({ cookie } = await signUp());
  data = await seed(cookie);
});
beforeEach(resetLimits);

describe("errors are JSON", () => {
  it("for broken JSON", async () => {
    const response = await request(app).post("/api/students").set("Cookie", cookie).set("Content-Type", "application/json").send("{oops");
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("INVALID_JSON");
  });

  it("for unknown routes and malformed URLs", async () => {
    expect((await api("get", "/nope", cookie)).body.code).toBe("ROUTE_NOT_FOUND");
    expect((await request(app).get("/elsewhere")).body.code).toBe("ROUTE_NOT_FOUND");
    const response = await api("get", "/students/%E0%A4%A", cookie);
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("for missing records, on every verb", async () => {
    for (const [method, body] of [["get"], ["patch", { name: "Physics" }], ["delete"]]) {
      const response = await api(method, "/departments/missing", cookie, body);
      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Department not found.");
    }
  });
});

describe("validation", () => {
  it("reports every bad field at once", async () => {
    const response = await api("post", "/courses", cookie, { name: "X", durationYears: 0 });
    expect(response.status).toBe(400);
    expect(response.body.errors.map(({ field }) => field).sort()).toEqual(["code", "departmentId", "durationYears", "name", "totalSemesters"]);
  });

  it("checks updates as strictly as creates", async () => {
    const path = `/courses/${data.course.id}`;
    expect((await api("put", path, cookie, { totalSemesters: -1 })).status).toBe(400);
    expect((await api("put", path, cookie, {})).status).toBe(400);
    expect((await api("put", path, cookie, { name: unique("Renamed") })).status).toBe(200);
  });

  it("names the field when a value is already taken", async () => {
    const response = await api("post", "/departments", cookie, { name: unique("Dept"), code: data.department.code });
    expect(response.status).toBe(409);
    expect(response.body.errors[0].field).toBe("code");
  });

  it("lets two accounts use the same codes", async () => {
    const other = await signUp();
    const { name, code } = data.department;
    expect((await api("post", "/departments", other.cookie, { name, code })).status).toBe(201);
  });

  it("refuses to delete a department that is still in use", async () => {
    const response = await api("delete", `/departments/${data.department.id}`, cookie);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("IN_USE");
  });

  it("keeps semester numbers within the course", async () => {
    const response = await api("post", "/semesters", cookie, { name: "Semester 9", number: 9, courseId: data.course.id });
    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe("number");
  });

  it("allows one attendance record per student, subject and day", async () => {
    const body = { studentId: data.student.id, subjectId: data.subject.id, status: "PRESENT" };
    const again = await api("post", "/attendances", cookie, { ...body, date: "2026-09-01T15:30:00Z" });
    expect(again.status).toBe(409);
  });

  it("works out the grade, and again when the marks change", async () => {
    expect(data.result.grade).toBe("A");
    const path = `/results/${data.result.id}`;
    expect((await api("patch", path, cookie, { marks: 40 })).body.data.grade).toBe("F");
    expect((await api("patch", path, cookie, { marks: 101 })).status).toBe(400);
    expect((await api("patch", path, cookie, { marks: 40, grade: "D" })).body.data.grade).toBe("D");
  });

  it("rejects image addresses that are not https", async () => {
    const path = `/students/${data.student.id}`;
    expect((await api("patch", path, cookie, { profileImage: "javascript:alert(1)" })).status).toBe(400);
    expect((await api("patch", path, cookie, { phone: "", email: "" })).body.data).toMatchObject({ phone: null, email: null });
  });
});

describe("lists", () => {
  it("search, filter, sort and page", async () => {
    const found = await api("get", `/students?search=ayesha&departmentId=${data.department.id}`, cookie);
    expect(found.body.pagination.total).toBe(1);
    expect((await api("get", "/students?search=nobody", cookie)).body.data).toEqual([]);
    expect((await api("get", "/students?gender=&sortBy=name&sortOrder=asc", cookie)).status).toBe(200);
    for (const path of ["enrollments", "attendances", "results"]) {
      expect((await api("get", `/${path}?sortBy=student&search=ayesha`, cookie)).body.pagination.total).toBe(1);
    }
  });

  it("treat wildcard characters as text", async () => {
    expect((await api("get", "/students?search=%25", cookie)).body.pagination.total).toBe(0);
    const body = { name: "Fifty_50% Off", registrationNumber: "W_1", gender: "OTHER", departmentId: data.department.id };
    const { body: created } = await api("post", "/students", cookie, body);
    for (const search of ["_50%25", "W_1"]) {
      expect((await api("get", `/students?search=${search}`, cookie)).body.data.map(({ id }) => id)).toEqual([created.data.id]);
    }
    await api("delete", `/students/${created.data.id}`, cookie).expect(200);
  });

  it("reject bad paging and unknown sort fields", async () => {
    for (const query of ["limit=5000", "page=0", "sortBy=ownerId", "gender=ROBOT"]) {
      expect((await api("get", `/students?${query}`, cookie)).status, query).toBe(400);
    }
  });
});

describe("a term with sample data", () => {
  let teacher, options;

  beforeAll(async () => {
    teacher = await signUp({ name: "Sample Teacher" });
    await api("post", "/account/sample-data", teacher.cookie).expect(201);
    options = (await api("get", "/options", teacher.cookie)).body.data;
  });

  const analytics = async (query = "") => {
    const day = (offset) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);
    return (await api("get", `/analytics?from=${day(75)}&to=${day(0)}${query}`, teacher.cookie)).body.data;
  };

  it("is only offered to an empty workspace", async () => {
    expect((await api("post", "/account/sample-data", teacher.cookie)).status).toBe(409);
  });

  it("marks a class, then corrects it", async () => {
    const subjectId = options.subjects.find(({ code }) => code === "CS-301").id;
    const date = new Date().toISOString().slice(0, 10);
    const path = `/register?subjectId=${subjectId}&date=${date}`;
    const before = (await api("get", path, teacher.cookie)).body.data;
    expect(before.students).toHaveLength(14);
    expect(before.days).toHaveLength(12);
    expect(before.students[0].classes).toBeGreaterThan(10);

    const save = (status) =>
      api("put", "/register", teacher.cookie, { subjectId, date, marks: before.students.map(({ id }) => ({ studentId: id, status })) });
    await save("PRESENT").expect(200);
    await save("LATE").expect(200);

    const after = (await api("get", path, teacher.cookie)).body.data;
    expect(after.students.every(({ marks }) => marks[date] === "LATE")).toBe(true);
    expect(after.students[0].classes).toBe(before.students[0].classes);
  });

  it("refuses future dates and repeated students", async () => {
    const subjectId = options.subjects[0].id;
    const { students } = (await api("get", `/register?subjectId=${subjectId}&date=2026-01-05`, teacher.cookie)).body.data;
    const mark = { studentId: students[0].id, status: "PRESENT" };
    expect((await api("put", "/register", teacher.cookie, { subjectId, date: "2099-01-01", marks: [mark] })).status).toBe(400);
    expect((await api("put", "/register", teacher.cookie, { subjectId, date: "2026-01-05", marks: [mark, mark] })).status).toBe(400);
  });

  it("enters marks for a class, then corrects them", async () => {
    const subjectId = options.subjects.find(({ code }) => code === "CS-305").id;
    const sheet = (await api("get", `/marksheet?subjectId=${subjectId}`, teacher.cookie)).body.data;
    expect(sheet.students.every(({ result }) => result === null)).toBe(true);

    const save = (marks) =>
      api("put", "/marksheet", teacher.cookie, { subjectId, totalMarks: 50, marks: sheet.students.map(({ id }) => ({ studentId: id, marks })) });
    await save(45).expect(200);
    await save(30).expect(200);
    expect((await save(51)).status).toBe(400);

    const after = (await api("get", `/marksheet?subjectId=${subjectId}`, teacher.cookie)).body.data;
    expect(after.totalMarks).toBe(50);
    expect(after.students[0].result).toMatchObject({ marks: 30, grade: "C" });
  });

  it("adds up", async () => {
    const all = await analytics();
    const parts = await Promise.all(options.subjects.map(({ id }) => analytics(`&subjectId=${id}`)));
    const sum = (pick) => parts.reduce((total, part) => total + pick(part), 0);

    expect(all.attendance.total).toBe(sum((part) => part.attendance.total));
    expect(all.results.total).toBe(sum((part) => part.results.total));
    expect(all.attendance.trend.reduce((total, week) => total + week.total, 0)).toBe(all.attendance.total);
    expect(all.results.grades.reduce((total, { count }) => total + count, 0)).toBe(all.results.total);
    expect(all.counts).toMatchObject({ students: 20, departments: 2, classes: 4 });
    expect(all.attendance.belowMinimum.students.every(({ rate }) => rate < 75)).toBe(true);
    expect(all.attendance.belowMinimum.students[0].recent.length).toBeLessThanOrEqual(12);
  });

  it("follows the account's own minimum attendance", async () => {
    await api("post", "/auth/update-user", teacher.cookie, { minimumAttendance: 100 }).expect(200);
    const strict = await analytics();
    expect(strict.minimumAttendance).toBe(100);
    expect(strict.attendance.belowMinimum.total).toBeGreaterThan(10);
  });

  it("keeps a teacher's subjects when the teacher is removed", async () => {
    const { teachers } = options;
    const imran = teachers.find(({ name }) => name === "Imran Rafiq");
    await api("delete", `/teachers/${imran.id}`, teacher.cookie).expect(200);
    const subjects = (await api("get", "/subjects?search=CS-303", teacher.cookie)).body.data;
    expect(subjects[0].teacher).toBeNull();
  });

  it("exports everything, then clears it", async () => {
    const file = await api("get", "/account/export", teacher.cookie);
    expect(file.headers["content-disposition"]).toMatch(/academic-export-.*\.json/);
    expect(file.body.student).toHaveLength(20);
    expect((await api("post", "/account/clear", teacher.cookie, {})).status).toBe(400);
    await api("post", "/account/clear", teacher.cookie, { confirm: "DELETE" }).expect(200);
    expect((await api("get", "/students", teacher.cookie)).body.pagination.total).toBe(0);
  });
});

it("limits how fast one account can write", async () => {
  const { cookie: busy } = await signUp();
  const responses = await Promise.all(Array.from({ length: 130 }, () => api("delete", "/students/none", busy)));
  expect(responses.filter(({ status }) => status === 429)).toHaveLength(10);
});

it("serves API docs that cover every resource", async () => {
  const response = await request(app).get("/api/docs/swagger-ui-init.js");
  for (const path of [...Object.keys(resources).map((name) => `${name}/{id}`), "register", "marksheet", "admin/users"]) {
    expect(response.text).toContain(`"/api/${path}"`);
  }
});

it("sends security headers", async () => {
  const { headers } = await api("get", "/health");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["cache-control"]).toBe("no-store");
  expect(headers["x-powered-by"]).toBeUndefined();
});

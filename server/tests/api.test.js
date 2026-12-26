import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../src/app.js";
import { resources } from "../src/resources/index.js";
import { api, seed, tokenFor, unique } from "./helpers.js";

let admin, teacher, student, data;

beforeAll(async () => {
  [admin, teacher, student] = await Promise.all(["ADMIN", "TEACHER", "STUDENT"].map(tokenFor));
  data = await seed(admin);
});

describe("access", () => {
  it.each(Object.keys(resources))("%s: checks who is asking before anything else", async (path) => {
    expect((await api("get", `/${path}`)).status).toBe(401);
    expect((await api("post", `/${path}`, null, {})).status).toBe(401);
    expect((await api("get", `/${path}`, student)).status).toBe(403);
    expect((await api("post", `/${path}`, teacher, {})).status).toBe(403);
    expect((await api("put", `/${path}/x`, teacher, {})).status).toBe(403);
    expect((await api("delete", `/${path}/x`, teacher)).status).toBe(403);
    expect((await api("get", `/${path}`, teacher)).status).toBe(200);
  });

  it("never lets a new account choose its own role", async () => {
    const response = await api("post", "/auth/register", null, {
      name: "Mallory",
      email: `${unique("m")}@example.test`,
      password: "Password123!",
      role: "ADMIN",
    });
    expect(response.status).toBe(201);
    expect(response.body.data.role).toBe("STUDENT");
  });

  it("never returns a password hash", async () => {
    const { student: person, subject } = data;
    await api("post", "/enrollments", admin, { studentId: person.id, subjectId: subject.id });

    for (const path of ["/students", `/students/${person.id}`, "/enrollments", "/teachers"]) {
      const response = await api("get", path, admin);
      expect(response.status).toBe(200);
      expect(JSON.stringify(response.body)).not.toMatch(/password|\$2[aby]\$/);
    }
  });

  it("rejects a forged token", async () => {
    expect((await api("get", "/students", "not.a.token")).status).toBe(401);
  });
});

describe("errors are JSON", () => {
  it("for broken JSON", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{oops");
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("INVALID_JSON");
  });

  it("for unknown routes and malformed URLs", async () => {
    expect((await api("get", "/nope")).body.code).toBe("ROUTE_NOT_FOUND");
    const response = await api("get", "/students/%E0%A4%A", admin);
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("for missing records, on every verb", async () => {
    for (const [method, body] of [["get"], ["patch", { name: "Physics" }], ["delete"]]) {
      const response = await api(method, "/departments/missing", admin, body);
      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Department not found.");
    }
  });
});

describe("validation", () => {
  it("reports every bad field at once", async () => {
    const response = await api("post", "/courses", admin, { name: "X", durationYears: 0 });
    expect(response.status).toBe(400);
    expect(response.body.errors.map(({ field }) => field).sort()).toEqual([
      "code",
      "departmentId",
      "durationYears",
      "name",
      "totalSemesters",
    ]);
  });

  it("checks updates as strictly as creates", async () => {
    const path = `/courses/${data.course.id}`;
    expect((await api("put", path, admin, { totalSemesters: -1 })).status).toBe(400);
    expect((await api("put", path, admin, {})).status).toBe(400);
    expect((await api("put", path, admin, { name: unique("Renamed") })).status).toBe(200);
  });

  it("names the field when a value is already taken", async () => {
    const response = await api("post", "/departments", admin, {
      name: unique("Dept"),
      code: data.department.code,
    });
    expect(response.status).toBe(409);
    expect(response.body.errors[0].field).toBe("code");
  });

  it("refuses links to records that do not exist", async () => {
    const response = await api("post", "/subjects", admin, {
      name: "Ghost",
      code: unique("S"),
      creditHours: 3,
      semesterId: "missing",
    });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("INVALID_REFERENCE");
  });

  it("refuses to delete a department that is still in use", async () => {
    const response = await api("delete", `/departments/${data.department.id}`, admin);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("IN_USE");
  });

  it("keeps semester numbers within the course", async () => {
    const response = await api("post", "/semesters", admin, {
      name: "Semester 9",
      number: 9,
      courseId: data.course.id,
    });
    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe("number");
  });

  it("allows one attendance record per student, subject and day", async () => {
    const body = { studentId: data.student.id, subjectId: data.subject.id, status: "PRESENT" };
    const first = await api("post", "/attendances", admin, { ...body, date: "2026-09-01T08:00:00Z" });
    const second = await api("post", "/attendances", admin, { ...body, date: "2026-09-01T15:30:00Z" });
    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
  });

  it("works out the grade, and again when the marks change", async () => {
    const body = { studentId: data.student.id, subjectId: data.subject.id, marks: 85, totalMarks: 100 };
    const created = await api("post", "/results", admin, body);
    expect(created.body.data.grade).toBe("A");

    const path = `/results/${created.body.data.id}`;
    expect((await api("patch", path, admin, { marks: 40 })).body.data.grade).toBe("F");
    expect((await api("patch", path, admin, { marks: 101 })).status).toBe(400);
    expect((await api("patch", path, admin, { marks: 40, grade: "D" })).body.data.grade).toBe("D");
  });
});

describe("lists", () => {
  it("searches, filters, sorts and pages", async () => {
    const found = await api("get", `/students?search=ayesha&departmentId=${data.department.id}`, admin);
    expect(found.body.pagination.total).toBe(1);
    expect(found.body.data[0].user.name).toBe("Ayesha Malik");

    expect((await api("get", "/students?search=nobody", admin)).body.data).toEqual([]);
    expect((await api("get", "/students?gender=&sortBy=name&sortOrder=asc", admin)).status).toBe(200);
  });

  it("rejects bad paging and unknown sort fields", async () => {
    for (const query of ["limit=5000", "page=0", "sortBy=password", "gender=ROBOT"]) {
      expect((await api("get", `/students?${query}`, admin)).status).toBe(400);
    }
  });

  it("filters attendance by date", async () => {
    const inside = await api("get", "/attendances?from=2026-09-01&to=2026-09-01", admin);
    const outside = await api("get", "/attendances?from=2026-10-01", admin);
    expect(inside.body.pagination.total).toBe(1);
    expect(outside.body.pagination.total).toBe(0);
  });
});

describe("people", () => {
  it("signs in with the password they were given, and deletes login and profile together", async () => {
    const body = {
      name: "Bilal Ahmed",
      email: `${unique("bilal")}@Example.test`,
      password: "Password123!",
      employeeId: unique("EMP"),
      departmentId: data.department.id,
      phone: "",
    };
    const created = await api("post", "/teachers", admin, body);
    expect(created.status).toBe(201);
    expect(created.body.data.phone).toBeNull();

    const login = { email: body.email, password: body.password };
    expect((await api("post", "/auth/login", null, login)).status).toBe(200);
    expect((await api("post", "/auth/login", null, { ...login, password: "wrong" })).status).toBe(401);

    expect((await api("delete", `/teachers/${created.body.data.id}`, admin)).status).toBe(200);
    expect((await api("post", "/auth/login", null, login)).status).toBe(401);
  });
});

it("serves API docs that cover every resource", async () => {
  const response = await request(app).get("/api-docs/swagger-ui-init.js");
  for (const path of Object.keys(resources)) expect(response.text).toContain(`"/api/${path}/{id}"`);
});

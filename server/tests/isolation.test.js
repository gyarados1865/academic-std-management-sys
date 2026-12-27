import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import prisma from "../src/lib/prisma.js";
import { readersOf, resources, writersOf } from "../src/resources/index.js";
import { addClass, api, create, jpeg, resetLimits, seed, signUp, unique, upload } from "./helpers.js";

/** URL path → the record Alice's department has there. */
const recordKeys = {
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
const readable = (role) => paths.filter((path) => readersOf(resources[path]).includes(role));
const writable = (role) => paths.filter((path) => writersOf(resources[path]).includes(role));

/** Two whole departments, and in Alice's a second teacher who teaches something else. */
let alice, bob, hers, his, colleague, admin;

beforeAll(async () => {
  const [first, second] = [await seed(), await seed()];
  [alice, hers] = [first, first.records];
  [bob, his] = [second, second.records];
  admin = await signUp({ name: "Admin", email: "admin@example.test" });
  colleague = await signUp({ name: "Kamran Colleague", portal: "teacher" });
  const { id } = await create("/teachers", alice.head.cookie, { name: "Kamran Colleague", employeeId: unique("E"), email: colleague.email });
  colleague.subject = (await addClass(alice.head.cookie, { teacherId: id })).subject;
});
beforeEach(resetLimits);

const snapshot = () =>
  Promise.all(Object.values(recordKeys).map((model) => prisma[model].findMany({ where: { departmentId: alice.department.id }, orderBy: { id: "asc" } })));
const statusOf = async (method, path, { cookie } = {}, body) => (await api(method, path, cookie, body)).status;

it("covers every resource", () => {
  expect(Object.keys(recordKeys).sort()).toEqual([...paths].sort());
});

describe("nobody outside reaches the records of a department", () => {
  const tryAll = async (who, readablePaths, writablePaths, path) => {
    const before = await snapshot();
    const { id } = hers[recordKeys[path]];
    const at = `/${path}/${id}`;

    if (readablePaths.includes(path)) {
      const list = await api("get", `/${path}?limit=100`, who.cookie).expect(200);
      expect(JSON.stringify(list.body)).not.toContain(id);
      expect(await statusOf("get", at, who)).toBe(404);
    } else {
      expect(await statusOf("get", `/${path}`, who)).toBe(403);
      expect(await statusOf("get", at, who)).toBe(403);
    }
    const refused = writablePaths.includes(path) ? 404 : 403;
    expect(await statusOf("put", at, who, change[path])).toBe(refused);
    expect(await statusOf("patch", at, who, change[path])).toBe(refused);
    expect(await statusOf("delete", at, who)).toBe(refused);
    expect(await snapshot()).toEqual(before);
  };

  it.each(paths)("the head of another department: %s", (path) => tryAll(bob.head, readable("hod"), writable("hod"), path));
  it.each(paths)("a teacher of another department: %s", (path) => tryAll(bob.teacher, readable("teacher"), writable("teacher"), path));
  it.each(paths)("a teacher in the same department, for a class that isn't theirs: %s", (path) => tryAll(colleague, readable("teacher"), writable("teacher"), path));
});

describe("a teacher", () => {
  it("reads and marks the classes they were given", async () => {
    for (const path of readable("teacher")) {
      const { id } = hers[recordKeys[path]];
      const list = (await api("get", `/${path}?limit=100`, alice.teacher.cookie).expect(200)).body.data;
      expect([path, list.map((row) => row.id)]).toEqual([path, [id]]);
      await api("get", `/${path}/${id}`, alice.teacher.cookie).expect(200);
    }
    await api("patch", `/attendances/${hers.attendance.id}`, alice.teacher.cookie, { status: "LATE" }).expect(200);
    await api("patch", `/results/${hers.result.id}`, alice.teacher.cookie, { remarks: "Neat" }).expect(200);
  });

  it("can't add students, or build courses, or hand out subjects", async () => {
    const { cookie } = alice.teacher;
    const attempts = [
      ["post", "/students", { name: "New Student", registrationNumber: "N1", gender: "MALE" }],
      ["patch", `/students/${hers.student.id}`, { name: "Renamed" }],
      ["delete", `/students/${hers.student.id}`],
      ["put", `/students/${hers.student.id}/photo`, upload(jpeg(1))],
      ["post", "/courses", { name: "Course", code: "C1", durationYears: 1, totalSemesters: 1 }],
      ["post", "/semesters", { name: "Semester 2", number: 2, courseId: hers.course.id }],
      ["post", "/subjects", { name: "Subject", code: "S1", creditHours: 1, semesterId: hers.semester.id }],
      ["patch", `/subjects/${colleague.subject.id}`, { teacherId: hers.teacher.id }],
      ["patch", `/subjects/${hers.subject.id}`, { name: "Renamed" }],
      ["post", "/teachers", { name: "Friend", employeeId: "F1" }],
      ["post", "/enrollments", { studentId: hers.student.id, subjectId: hers.subject.id }],
      ["post", "/attendances", { studentId: hers.student.id, subjectId: hers.subject.id, date: "2026-09-02", status: "PRESENT" }],
      ["post", "/results", { studentId: hers.student.id, subjectId: hers.subject.id, marks: 1, totalMarks: 1 }],
      ["get", "/department"],
      ["patch", "/department", { minimumAttendance: 1 }],
      ["post", "/admin/departments", { name: "Mine", code: "MINE" }],
      ["get", "/department/requests"],
      ["post", "/department/requests/x/accept", {}],
      ["post", "/department/requests/x/decline"],
      ["post", "/department/enroll", { subjectId: hers.subject.id, studentIds: [hers.student.id] }],
      ["get", "/department/export"],
      ["post", "/department/sample-data"],
      ["post", "/department/clear", { confirm: "DELETE" }],
    ];
    const before = await snapshot();
    for (const [method, path, body] of attempts) expect([method, path, await statusOf(method, path, { cookie }, body)]).toEqual([method, path, 403]);
    expect(await snapshot()).toEqual(before);
  });

  it("sees a shared student only through their own class, and no home address", async () => {
    await api("patch", `/students/${hers.student.id}`, alice.head.cookie, { address: "House 1, Lahore", dateOfBirth: "2005-02-01" }).expect(200);
    await create("/department/enroll", alice.head.cookie, { subjectId: colleague.subject.id, studentIds: [hers.student.id] });
    try {
      const { data } = (await api("get", `/students/${hers.student.id}`, colleague.cookie).expect(200)).body;
      expect(data.enrollments.map(({ subject }) => subject.id)).toEqual([colleague.subject.id]);
      expect(data).toMatchObject({ attendances: [], results: [] });
      expect(data).not.toHaveProperty("address");
      expect(data).not.toHaveProperty("dateOfBirth");
      expect((await api("get", `/students?subjectId=${hers.subject.id}`, colleague.cookie)).body.data).toEqual([]);
      const [listed] = (await api("get", "/students", colleague.cookie)).body.data;
      expect(listed._count.enrollments).toBe(1);
      expect(listed).not.toHaveProperty("address");
      expect((await api("get", `/students/${hers.student.id}`, alice.head.cookie)).body.data.address).toBe("House 1, Lahore");
    } finally {
      await prisma.enrollment.deleteMany({ where: { subjectId: colleague.subject.id } });
    }
  });

  it("loses a class when it goes to someone else, or when they stop teaching", async () => {
    const { cookie } = alice.head;
    const sees = async () => (await api("get", "/subjects", alice.teacher.cookie)).body.data.length;
    await api("patch", `/subjects/${hers.subject.id}`, cookie, { teacherId: null }).expect(200);
    expect(await sees()).toBe(0);
    expect(await statusOf("get", `/register?subjectId=${hers.subject.id}&date=2026-09-01`, alice.teacher)).toBe(404);
    await api("patch", `/subjects/${hers.subject.id}`, cookie, { teacherId: hers.teacher.id }).expect(200);
    expect(await sees()).toBe(1);
    await api("patch", `/teachers/${hers.teacher.id}`, cookie, { isActive: false }).expect(200);
    expect(await sees()).toBe(0);
    await api("patch", `/teachers/${hers.teacher.id}`, cookie, { isActive: true }).expect(200);
    expect(await sees()).toBe(1);
  });
});

it("lets a head look at marks, and only the teacher change them", async () => {
  const { cookie } = alice.head;
  const mark = { subjectId: hers.subject.id, date: "2026-09-01", marks: [{ studentId: hers.student.id, status: "ABSENT" }] };
  await api("get", `/register?subjectId=${hers.subject.id}&date=2026-09-01`, cookie).expect(200);
  await api("get", `/marksheet?subjectId=${hers.subject.id}`, cookie).expect(200);
  await api("put", "/register", cookie, mark).expect(404);
  await api("put", "/marksheet", cookie, { subjectId: hers.subject.id, totalMarks: 10, marks: [{ studentId: hers.student.id, marks: 1 }] }).expect(404);
  await api("patch", `/results/${hers.result.id}`, cookie, { marks: 1 }).expect(403);
  await api("delete", `/attendances/${hers.attendance.id}`, cookie).expect(403);
  await api("post", "/students", cookie, { name: "By Hand", registrationNumber: "H1", gender: "MALE" }).expect(403);
});

const sharedRoutes = [
  ...paths.flatMap((path) => [["get", `/${path}`], ["get", `/${path}/x`], ["post", `/${path}`], ["put", `/${path}/x`], ["patch", `/${path}/x`], ["delete", `/${path}/x`]]),
  ["get", "/options"],
  ["get", "/analytics?from=2026-08-01&to=2026-12-31"],
  ["get", "/register?subjectId=x&date=2026-09-01"],
  ["put", "/register"],
  ["get", "/marksheet?subjectId=x"],
  ["put", "/marksheet"],
  ...["students", "teachers"].flatMap((path) => [["get", `/${path}/x/photo`], ["put", `/${path}/x/photo`], ["delete", `/${path}/x/photo`]]),
  ["get", "/department"],
  ["patch", "/department"],
  ["get", "/department/requests"],
  ["post", "/department/requests/x/accept"],
  ["post", "/department/requests/x/decline"],
  ["post", "/department/enroll"],
  ["get", "/department/export"],
  ["post", "/department/sample-data"],
  ["post", "/department/clear"],
];
const staffRoutes = [["get", "/teacher"], ["get", "/teacher/photo/x"]];
const teacherRoutes = [["get", "/teacher/departments"], ["post", "/teacher/request"], ["delete", "/teacher/request"]];
const studentRoutes = [["get", "/student"], ["get", "/student/photo/x"], ["get", "/student/programmes"], ["get", "/student/request"], ["post", "/student/request"], ["delete", "/student/request"]];
const adminRoutes = [
  ["get", "/admin/overview"],
  ["get", "/admin/users"],
  ["get", "/admin/users/x"],
  ["get", "/admin/users/x/photo"],
  ["patch", "/admin/users/x"],
  ["delete", "/admin/users/x"],
  ["post", "/admin/users/x/sign-out"],
  ["get", "/admin/departments"],
  ["post", "/admin/departments"],
  ["patch", "/admin/departments/x"],
  ["delete", "/admin/departments/x"],
  ["get", "/admin/activity"],
];
const accountRoutes = [
  ["get", "/account/photo"],
  ["put", "/account/photo"],
  ["delete", "/account/photo"],
  ["patch", "/account/card"],
  ["get", "/notifications"],
  ["put", "/notifications/read"],
  ["delete", "/notifications"],
];
const statuses = (routes, who) =>
  Promise.all(routes.map(async ([method, path]) => `${method} ${path} ${await statusOf(method, path, who, method === "get" || method === "delete" ? undefined : {})}`));
const all = (routes, status) => routes.map(([method, path]) => `${method} ${path} ${status}`);

describe("every portal is closed to the others", () => {
  it("and all of them to someone who isn't signed in", async () => {
    const routes = [...sharedRoutes, ...staffRoutes, ...teacherRoutes, ...studentRoutes, ...adminRoutes, ...accountRoutes];
    expect(await statuses(routes)).toEqual(all(routes, 401));
  });

  it("to a student", async () => {
    const routes = [...sharedRoutes, ...staffRoutes, ...teacherRoutes, ...adminRoutes];
    expect(await statuses(routes, alice.student)).toEqual(all(routes, 403));
  });

  it("to an admin, for everything but looking", async () => {
    const before = await snapshot();
    const looks = ([method, path]) => method === "get" && !path.startsWith("/department");
    const routes = [...sharedRoutes.filter((route) => !looks(route)), ...staffRoutes, ...teacherRoutes, ...studentRoutes];
    expect(await statuses(routes, admin)).toEqual(all(routes, 403));
    for (const path of paths) {
      const at = `/${path}/${hers[recordKeys[path]].id}`;
      for (const method of ["put", "patch"]) expect([path, await statusOf(method, at, admin, change[path])]).toEqual([path, 403]);
      expect([path, await statusOf("delete", at, admin)]).toEqual([path, 403]);
    }
    const mark = { subjectId: hers.subject.id, date: "2026-09-01", marks: [{ studentId: hers.student.id, status: "ABSENT" }] };
    expect(await statusOf("put", "/register", admin, mark)).toBe(403);
    expect(await statusOf("put", "/marksheet", admin, { subjectId: hers.subject.id, totalMarks: 10, marks: [{ studentId: hers.student.id, marks: 1 }] })).toBe(403);
    expect(await statusOf("put", `/students/${hers.student.id}/photo`, admin, upload(jpeg(1)))).toBe(403);
    expect(await snapshot()).toEqual(before);
  });

  it("to a teacher and a head of department", async () => {
    expect(await statuses([...studentRoutes, ...adminRoutes], alice.teacher)).toEqual(all([...studentRoutes, ...adminRoutes], 403));
    expect(await statuses([...studentRoutes, ...teacherRoutes, ...adminRoutes], alice.head)).toEqual(all([...studentRoutes, ...teacherRoutes, ...adminRoutes], 403));
  });
});

describe("an admin", () => {
  const get = async (path) => (await api("get", path, admin.cookie).expect(200)).body;

  it.each(paths)("opens every department's %s, and can narrow them to one", async (path) => {
    const key = recordKeys[path];
    const list = await get(`/${path}?limit=100`);
    const byId = new Map(list.data.map((row) => [row.id, row]));
    expect(byId.get(hers[key].id).department).toMatchObject({ id: alice.department.id, name: alice.department.name });
    expect(byId.get(his[key].id).department).toMatchObject({ id: bob.department.id });

    const narrowed = await get(`/${path}?limit=100&departmentId=${bob.department.id}`);
    expect(new Set(narrowed.data.map((row) => row.department.id))).toEqual(new Set([bob.department.id]));

    expect((await get(`/${path}/${hers[key].id}`)).data).toMatchObject({ id: hers[key].id, department: { id: alice.department.id } });
    expect(await statusOf("get", `/${path}/nothing`, admin)).toBe(404);
  });

  it("sees a student with their department, course, semester, subjects, teachers and marks", async () => {
    const { data } = await get(`/students/${hers.student.id}`);
    expect(data).toMatchObject({
      department: { name: alice.department.name, minimumAttendance: 75 },
      semester: { id: hers.semester.id, course: { id: hers.course.id, name: hers.course.name } },
      account: { id: alice.student.id, role: "student" },
    });
    expect(data.enrollments).toHaveLength(1);
    expect(data.enrollments[0].subject).toMatchObject({ id: hers.subject.id, teacher: { id: hers.teacher.id, name: hers.teacher.name }, semester: { course: { id: hers.course.id } } });
    expect(data).toHaveProperty("address");
    expect(data.attendances).toHaveLength(1);
    expect(data.results).toMatchObject([{ marks: 85 }]);
  });

  it("follows a teacher, a course and a department down to the subjects", async () => {
    const teacher = (await get(`/teachers/${hers.teacher.id}`)).data;
    expect(teacher).toMatchObject({ account: { id: alice.teacher.id, role: "teacher" }, subjects: [{ id: hers.subject.id, semester: { course: { id: hers.course.id } }, _count: { enrollments: 1 } }] });
    const course = (await get(`/courses/${hers.course.id}`)).data;
    expect(course.semesters).toMatchObject([{ id: hers.semester.id, subjects: [{ id: hers.subject.id, teacher: { id: hers.teacher.id } }] }]);
    const department = (await get(`/admin/departments/${alice.department.id}`)).data;
    expect(department).toMatchObject({ head: { id: alice.head.id }, totals: { students: 1 } });
    expect(department.courses.flatMap(({ semesters }) => semesters.flatMap(({ subjects }) => subjects.map(({ id }) => id)))).toContain(hers.subject.id);
    expect(JSON.stringify(department)).not.toContain(his.subject.id);
    expect(await statusOf("get", "/admin/departments/nothing", admin)).toBe(404);
  });

  it("gets from an account to its records", async () => {
    expect((await get(`/admin/users/${alice.student.id}`)).data).toMatchObject({ students: [{ id: hers.student.id, department: { id: alice.department.id }, semester: { id: hers.semester.id } }], teachers: [] });
    expect((await get(`/admin/users/${alice.teacher.id}`)).data).toMatchObject({ students: [], teachers: [{ id: hers.teacher.id, subjects: [{ id: hers.subject.id }] }] });
  });

  it("looks at registers and marksheets without a pen", async () => {
    expect((await get(`/register?subjectId=${hers.subject.id}&date=2026-09-01`)).data).toMatchObject({ canMark: false, students: [{ id: hers.student.id }] });
    expect((await get(`/marksheet?subjectId=${hers.subject.id}`)).data).toMatchObject({ canMark: false, students: [{ result: { marks: 85 } }] });
  });

  it("chooses from every department, and compares them", async () => {
    const options = (await get("/options")).data;
    for (const key of ["courses", "semesters", "subjects", "teachers"]) expect(new Set(options[key].map((row) => row.departmentId))).toEqual(new Set(options.departments.map(({ id }) => id)));
    const range = "/analytics?from=2026-08-01&to=2026-12-31";
    const whole = (await get(range)).data;
    expect(whole.compare.departments.map(({ id }) => id).sort()).toEqual([alice.department.id, bob.department.id].sort());
    const one = (await get(`${range}&departmentId=${alice.department.id}`)).data;
    expect(one.compare.departments.map(({ id }) => id)).toEqual([alice.department.id]);
    expect(one.counts.students).toBe(1);
    expect(JSON.stringify(one)).not.toContain(his.student.id);
  });
});

describe("filters never open another department", () => {
  it("in lists", async () => {
    const asked = [`departmentId=${alice.department.id}`, `courseId=${hers.course.id}`, `teacherId=${hers.teacher.id}`, `semesterId=${hers.semester.id}`];
    for (const path of ["students", "subjects", "enrollments", "attendances", "results"]) {
      for (const who of [bob.head, ...(readable("teacher").includes(path) ? [bob.teacher] : [])]) {
        for (const filter of asked) {
          const { body } = await api("get", `/${path}?${filter}`, who.cookie).expect(200);
          expect([path, filter, body.data]).toEqual([path, filter, []]);
        }
      }
    }
  });

  it("in analytics", async () => {
    for (const filter of [`departmentId=${alice.department.id}`, `courseId=${hers.course.id}`, `teacherId=${hers.teacher.id}`]) {
      for (const who of [bob.head, bob.teacher]) {
        const { data } = (await api("get", `/analytics?from=2026-08-01&to=2026-12-31&${filter}`, who.cookie).expect(200)).body;
        expect(data.counts.students).toBe(0);
        expect(data.attendance.total).toBe(0);
        expect(data.results.total).toBe(0);
        expect(Object.values(data.compare).flat()).toEqual([]);
      }
    }
  });

  it("and only an admin can compare departments, or a teacher's own classes with another's", async () => {
    const compare = async ({ cookie }) => Object.keys((await api("get", "/analytics?from=2026-08-01&to=2026-12-31", cookie).expect(200)).body.data.compare);
    expect(await compare(alice.teacher)).toEqual(["subjects", "courses"]);
    expect(await compare(alice.head)).toEqual(["subjects", "courses", "teachers"]);
    expect(await compare(admin)).toEqual(["subjects", "courses", "teachers", "departments"]);
  });
});

describe("Bob cannot attach his records to Alice's", () => {
  it("when creating", async () => {
    const attempts = [
      ["/semesters", { name: "S2", number: 2, courseId: hers.course.id }],
      ["/subjects", { name: "J1", code: "J1", creditHours: 1, semesterId: hers.semester.id }],
      ["/subjects", { name: "J2", code: "J2", creditHours: 1, semesterId: his.semester.id, teacherId: hers.teacher.id }],
      ["/enrollments", { studentId: hers.student.id, subjectId: his.subject.id }],
      ["/enrollments", { studentId: his.student.id, subjectId: hers.subject.id }],
      ["/department/enroll", { studentIds: [hers.student.id], subjectId: his.subject.id }],
    ];
    const before = await snapshot();
    for (const [path, body] of attempts) expect([path, await statusOf("post", path, bob.head, body)]).toEqual([path, 400]);
    expect(await snapshot()).toEqual(before);
  });

  it("when updating", async () => {
    expect(await statusOf("patch", `/students/${his.student.id}`, bob.head, { semesterId: hers.semester.id })).toBe(400);
    expect(await statusOf("patch", `/subjects/${his.subject.id}`, bob.head, { teacherId: hers.teacher.id })).toBe(400);
    // What a record is about can't change at all.
    expect(await statusOf("patch", `/results/${his.result.id}`, bob.teacher, { subjectId: hers.subject.id })).toBe(400);
    expect(await statusOf("patch", `/enrollments/${his.enrollment.id}`, bob.head, { subjectId: hers.subject.id })).toBe(400);
  });

  it("by sending a department", async () => {
    const { id } = await create("/courses", bob.head.cookie, { name: "Planted", code: "PLANT", durationYears: 1, totalSemesters: 1, departmentId: alice.department.id });
    expect((await prisma.course.findUnique({ where: { id } })).departmentId).toBe(bob.department.id);
    await api("patch", `/courses/${id}`, bob.head.cookie, { departmentId: alice.department.id }).expect(400);
  });

  it("even if the application code had a bug, because the database refuses", async () => {
    await expect(
      prisma.semester.create({ data: { departmentId: bob.department.id, courseId: hers.course.id, name: "Bug", number: 3 } })
    ).rejects.toMatchObject({ code: "P2003" });
    await expect(
      prisma.student.update({ where: { id: his.student.id }, data: { semesterId: hers.semester.id } })
    ).rejects.toMatchObject({ code: "P2003" });
  });
});

describe("summaries only count what the caller may see", () => {
  const outsiders = () => [bob.head, bob.teacher, colleague];

  it("in the register and marksheet", async () => {
    const mark = { studentId: hers.student.id, status: "ABSENT" };
    for (const who of outsiders()) {
      expect(await statusOf("get", `/register?subjectId=${hers.subject.id}&date=2026-09-01`, who)).toBe(404);
      expect(await statusOf("get", `/marksheet?subjectId=${hers.subject.id}`, who)).toBe(404);
    }
    for (const who of [bob.teacher, colleague]) {
      expect(await statusOf("put", "/register", who, { subjectId: hers.subject.id, date: "2026-09-01", marks: [mark] })).toBe(404);
      expect(await statusOf("put", "/marksheet", who, { subjectId: hers.subject.id, totalMarks: 10, marks: [{ studentId: hers.student.id, marks: 1 }] })).toBe(404);
    }
    // Their own class, someone else's student.
    expect(await statusOf("put", "/register", bob.teacher, { subjectId: his.subject.id, date: "2026-09-01", marks: [mark] })).toBe(400);
    expect(await statusOf("put", "/marksheet", colleague, { subjectId: colleague.subject.id, totalMarks: 10, marks: [{ studentId: hers.student.id, marks: 1 }] })).toBe(400);
  });

  it("in analytics, options and exports", async () => {
    const range = "from=2026-08-01&to=2026-12-31";
    const secrets = [alice.student.email, ...["subject", "student", "attendance", "result", "enrollment"].map((key) => hers[key].id)];
    for (const who of outsiders()) {
      for (const path of ["/options", ...["", `&subjectId=${hers.subject.id}`, `&semesterId=${hers.semester.id}`].map((filter) => `/analytics?${range}${filter}`)]) {
        const text = JSON.stringify((await api("get", path, who.cookie).expect(200)).body);
        for (const secret of secrets) expect(text).not.toContain(secret);
      }
    }
    const file = JSON.stringify((await api("get", "/department/export", bob.head.cookie).expect(200)).body);
    for (const secret of [...secrets, alice.department.id, alice.head.email]) expect(file).not.toContain(secret);
  });

  it("when clearing a department", async () => {
    const before = await snapshot();
    const carol = await seed();
    await api("post", "/department/clear", carol.head.cookie, { confirm: "DELETE" }).expect(200);
    expect(await prisma.student.count({ where: { departmentId: carol.department.id } })).toBe(0);
    expect(await snapshot()).toEqual(before);
  });
});

it("keeps the admin's front pages to accounts and totals, and never sends a password or a token", async () => {
  const pages = await Promise.all(["/admin/users", `/admin/users/${alice.head.id}`, "/admin/activity", "/admin/overview", "/admin/departments"].map((path) => api("get", path, admin.cookie).expect(200)));
  const text = JSON.stringify(pages.map(({ body }) => body));
  expect(text).toContain(alice.head.email);
  expect(text).toContain(alice.department.name);
  for (const record of Object.values(hers)) expect(text).not.toContain(record.id);
  expect(text).not.toMatch(/Databases|password|token/i);
});

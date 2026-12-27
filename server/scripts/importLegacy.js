/**
 * Copies the departments of the first version of this project, with everything in them.
 * The old database is only ever read. Safe to run again: rows already copied are skipped.
 *
 *   npm run db:import
 *
 * The departments arrive without a head. An admin then gives each one to a head of department.
 */
import "dotenv/config";

import { createHash } from "node:crypto";

import pg from "pg";

import { secureUrl } from "../src/config/databaseUrl.js";
import { env } from "../src/config/env.js";
import prisma from "../src/lib/prisma.js";

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const source = secureUrl(process.env.LEGACY_DATABASE_URL);
if (!source) fail("Set LEGACY_DATABASE_URL in server/.env to the old database.");
if (source === env.DATABASE_URL) fail("LEGACY_DATABASE_URL and DATABASE_URL are the same database.");

// The old columns hold UTC times without saying so. The driver would otherwise read
// them in this computer's time zone, which can move a date to the day before.
const TIMESTAMP = 1114;
const types = {
  getTypeParser: (type, format) =>
    type === TIMESTAMP ? (text) => new Date(`${text.replace(" ", "T")}Z`) : pg.types.getTypeParser(type, format),
};

const old = new pg.Client({ connectionString: source, types });
await old.connect();
await old.query("SET default_transaction_read_only = on");

const read = async (sql) => (await old.query(sql)).rows;

try {
  // Students and teachers used to be logins. Their name and email move onto the record.
  const person = (table) => `
    SELECT p.*, u."name", lower(u."email") AS email
    FROM "${table}" p JOIN "User" u ON u."id" = p."userId"`;
  const withoutLogin = ({ userId, ...row }) => row;

  const departments = await read(`SELECT * FROM "Department"`);
  const teachers = (await read(person("Teacher"))).map(withoutLogin);
  const students = (await read(person("Student"))).map(withoutLogin);
  const courses = await read(`SELECT * FROM "Course"`);
  const semesters = await read(`SELECT * FROM "Semester"`);
  const subjects = await read(`SELECT * FROM "Subject"`);
  const enrollments = await read(`SELECT * FROM "Enrollment"`);
  const attendances = await read(`SELECT * FROM "Attendance"`);
  const results = await read(`SELECT * FROM "Result"`);

  // Only people and courses used to name their department. The rest follows from the course.
  const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
  const place = (rows, key, parents) => {
    const found = byId(parents);
    for (const row of rows) row.departmentId = found.get(row[key]).departmentId;
  };
  place(semesters, "courseId", courses);
  place(subjects, "semesterId", semesters);
  for (const rows of [enrollments, attendances, results]) place(rows, "subjectId", subjects);

  // Someone who took a subject of another department now has a record there too.
  const known = byId(students);
  const recordIn = (id, departmentId) => {
    const original = known.get(id);
    if (original.departmentId === departmentId) return id;
    const copyId = createHash("md5").update(id + departmentId).digest("hex");
    if (!known.has(copyId)) {
      const copy = { ...original, id: copyId, departmentId };
      known.set(copyId, copy);
      students.push(copy);
    }
    return copyId;
  };
  for (const row of [...enrollments, ...attendances, ...results]) row.studentId = recordIn(row.studentId, row.departmentId);

  // A student is in the semester that most of their current subjects belong to.
  const semesterOf = new Map(subjects.map(({ id, semesterId }) => [id, semesterId]));
  const taken = new Map();
  for (const { studentId, subjectId, status } of enrollments) {
    if (status !== "ENROLLED") continue;
    const counts = taken.get(studentId) ?? new Map();
    const semesterId = semesterOf.get(subjectId);
    taken.set(studentId, counts.set(semesterId, (counts.get(semesterId) ?? 0) + 1));
  }
  for (const student of students) {
    const [most] = [...(taken.get(student.id) ?? [])].sort((a, b) => b[1] - a[1]);
    student.semesterId = most?.[0] ?? null;
  }

  // Parents first: each table only refers to the ones above it.
  const tables = {
    department: departments,
    teacher: teachers,
    course: courses,
    semester: semesters,
    student: students,
    subject: subjects,
    enrollment: enrollments,
    attendance: attendances,
    result: results,
  };

  await prisma.$transaction(
    async (tx) => {
      const clash = await tx.department.findFirst({
        where: {
          id: { notIn: departments.map(({ id }) => id) },
          OR: [{ name: { in: departments.map(({ name }) => name) } }, { code: { in: departments.map(({ code }) => code) } }],
        },
      });
      if (clash) throw new Error(`There already is another department called ${clash.name} (${clash.code}).`);

      for (const [table, data] of Object.entries(tables)) {
        const { count } = await tx[table].createMany({ data, skipDuplicates: true });
        console.log(`${table.padEnd(11)} ${data.length} found, ${count} copied`);
      }
    },
    { timeout: 120_000 }
  );

  const [{ logins }] = await read(`
    SELECT count(*)::int AS logins FROM "User" u
    WHERE NOT EXISTS (SELECT 1 FROM "Student" s WHERE s."userId" = u."id")
      AND NOT EXISTS (SELECT 1 FROM "Teacher" t WHERE t."userId" = u."id")`);
  console.log(`\nDone. ${logins} old logins had no student or teacher record and were left behind.`);
  console.log("Sign in as an admin and open Departments to give each one to a head of department.");
} catch (error) {
  console.error("Nothing was imported:", error.message);
  process.exitCode = 1;
} finally {
  await old.end();
  await prisma.$disconnect();
}

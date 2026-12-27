import { Prisma } from "@prisma/client";

import { GRADES } from "../lib/grades.js";
import prisma from "../lib/prisma.js";
import { isSchool, seesWhole, sqlIn } from "../lib/scope.js";

const { sql, empty, join, raw } = Prisma;
const DAY = 24 * 60 * 60 * 1000;

/** Late still counts as attended. */
const attended = sql`count(*) FILTER (WHERE a."status" <> 'ABSENT')::int`;

const average = sql`avg(r."marks" / r."totalMarks") * 100`;

const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null);

const bucketFor = (from, to) => {
  const days = (to - from) / DAY;
  if (days <= 31) return "day";
  return days <= 190 ? "week" : "month";
};

/** Everything a subject is part of. Every query knows it as j, m, c, d and t. */
const around = sql`
  JOIN "Semester" m ON m."id" = j."semesterId"
  JOIN "Course" c ON c."id" = m."courseId"
  JOIN "Department" d ON d."id" = j."departmentId"
  LEFT JOIN "Teacher" t ON t."id" = j."teacherId"`;

const columns = { departmentId: raw(`j."departmentId"`), courseId: raw(`m."courseId"`), semesterId: raw(`j."semesterId"`), subjectId: raw(`j."id"`), teacherId: raw(`j."teacherId"`) };
const chosen = (filters) => {
  const asked = Object.entries(columns).filter(([key]) => filters[key]);
  return asked.length ? sql`AND ${join(asked.map(([key, column]) => sql`${column} = ${filters[key]}`), " AND ")}` : empty;
};

/** Every query goes through one of these three, so none can forget the scope. */
const attendanceIn = (scope, filters, from, to) => sql`
  FROM "Attendance" a
  JOIN "Student" s ON s."id" = a."studentId"
  JOIN "Subject" j ON j."id" = a."subjectId"
  ${around}
  WHERE ${sqlIn(scope, raw("a"))} AND a."date" BETWEEN ${from}::date AND ${to}::date ${chosen(filters)}`;

const resultsIn = (scope, filters) => sql`
  FROM "Result" r
  JOIN "Student" s ON s."id" = r."studentId"
  JOIN "Subject" j ON j."id" = r."subjectId"
  ${around}
  WHERE ${sqlIn(scope, raw("r"))} ${chosen(filters)}`;

/** Everyone who takes a class now, once for each class. */
const takingIn = (scope, filters) => sql`
  FROM "Subject" j
  ${around}
  JOIN "Enrollment" e ON e."subjectId" = j."id" AND e."status" = 'ENROLLED'
  JOIN "Student" s ON s."id" = e."studentId" AND s."isActive"
  LEFT JOIN "Attendance" a ON a."subjectId" = j."id" AND a."studentId" = e."studentId" AND a."date" = ${filters.today ?? filters.to}::date
  WHERE ${sqlIn(scope)} ${chosen(filters)}`;

/** The minimum the department asks for. Nothing when what is shown spans departments that ask for different ones. */
const minimumFor = async (scope, filters) => {
  const rows = scope.departmentId
    ? await prisma.$queryRaw`SELECT d."minimumAttendance" AS minimum FROM "Department" d WHERE d."id" = ${scope.departmentId}`
    : await prisma.$queryRaw`SELECT DISTINCT d."minimumAttendance" AS minimum FROM "Subject" j ${around} WHERE ${sqlIn(scope)} ${chosen(filters)}`;
  return rows.length > 1 ? null : (rows[0]?.minimum ?? 75);
};

/** The same figures for every subject, course, teacher and department at once. */
const eachGroup = sql`
  CASE WHEN GROUPING(j."id") = 0 THEN 'subjects' WHEN GROUPING(c."id") = 0 THEN 'courses' WHEN GROUPING(t."id") = 0 THEN 'teachers' ELSE 'departments' END AS kind,
  COALESCE(j."id", c."id", t."id", d."id") AS id,
  COALESCE(j."code", c."code", d."code") AS code,
  COALESCE(j."name", c."name", t."name", d."name") AS name`;
const byGroup = sql`GROUP BY GROUPING SETS ((j."id", j."code", j."name"), (c."id", c."code", c."name"), (t."id", t."name"), (d."id", d."code", d."name"))`;

/** What each person can compare. A teacher sees no other teachers, and a head no other departments. */
const comparable = (scope) => ["subjects", "courses", ...(seesWhole(scope) ? ["teachers"] : []), ...(isSchool(scope) ? ["departments"] : [])];

const groupsOf = (scope, ...parts) => {
  const groups = Object.fromEntries(comparable(scope).map((kind) => [kind, new Map()]));
  for (const { kind, id, code, name, ...figures } of parts.flat()) {
    // A subject without a teacher counts everywhere but among the teachers.
    if (!id || !groups[kind]) continue;
    const nothing = { id, code, name, students: 0, subjects: 0, marks: 0, rate: null, results: 0, average: null, passRate: null };
    groups[kind].set(id, { ...(groups[kind].get(id) ?? nothing), ...figures });
  }
  const label = ({ code, name }) => code ?? name;
  return Object.fromEntries(Object.entries(groups).map(([kind, rows]) => [kind, [...rows.values()].sort((a, b) => label(a).localeCompare(label(b)))]));
};

const MOST = 50;

export const getAnalytics = async (scope, filters) => {
  const { from, to } = filters;
  const bucket = bucketFor(from, to);

  const previousTo = new Date(from.getTime() - DAY);
  const previousFrom = new Date(previousTo.getTime() - (to - from));

  const current = attendanceIn(scope, filters, from, to);
  const previous = attendanceIn(scope, filters, previousFrom, previousTo);
  const results = resultsIn(scope, filters);
  const taking = takingIn(scope, filters);
  const late = sql`count(*) FILTER (WHERE a."status" = 'LATE')::int`;
  const passed = sql`count(*) FILTER (WHERE r."grade" <> 'F')::int`;
  const failed = sql`count(*) FILTER (WHERE r."grade" = 'F')`;
  const person = sql`s."id", s."name", s."registrationNumber", s."photoId"`;
  const belowMinimum = sql`GROUP BY s."id", d."id" HAVING ${attended} * 100.0 / count(*) < d."minimumAttendance"`;

  const [minimumAttendance, [totals], [before], trend, weekdays, low, [lowCount], bands, [marks], grades, top, failing, [failingCount], [counts], classes, attendanceGroups, resultGroups, takingGroups] = await Promise.all([
    minimumFor(scope, filters),
    prisma.$queryRaw`SELECT count(*)::int AS total, ${attended} AS attended, ${late} AS late ${current}`,
    prisma.$queryRaw`SELECT count(*)::int AS total, ${attended} AS attended ${previous}`,
    prisma.$queryRaw`SELECT to_char(date_trunc(${bucket}, a."date"), 'YYYY-MM-DD') AS date,
      count(*)::int AS total, ${attended} AS attended, ${late} AS late ${current} GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw`SELECT extract(isodow FROM a."date")::int AS day, count(*)::int AS total, ${attended} AS attended ${current} GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw`SELECT ${person}, count(*)::int AS total, ${attended} AS attended,
      (array_agg(a."status"::text ORDER BY a."date" DESC, a."id"))[1:12] AS recent
      ${current} ${belowMinimum}
      ORDER BY ${attended} * 1.0 / count(*), s."name" LIMIT 20`,
    prisma.$queryRaw`SELECT count(*)::int AS students FROM (SELECT 1 ${current} ${belowMinimum}) AS below`,
    // How students are spread over the attendance they have, and the marks that go with it.
    prisma.$queryRaw`WITH rates AS (SELECT s."id", ${attended} * 100.0 / count(*) AS rate ${current} GROUP BY s."id"),
      scores AS (SELECT s."id", ${average} AS average ${results} GROUP BY s."id")
      SELECT CASE WHEN rate >= 90 THEN 90 WHEN rate >= 75 THEN 75 WHEN rate >= 60 THEN 60 ELSE 0 END AS "from",
        count(*)::int AS students, avg(average) AS average
      FROM rates LEFT JOIN scores USING ("id") GROUP BY 1`,
    prisma.$queryRaw`SELECT count(*)::int AS total, ${average} AS average, ${passed} AS passed ${results}`,
    prisma.$queryRaw`SELECT r."grade"::text AS grade, count(*)::int AS count ${results} GROUP BY 1`,
    prisma.$queryRaw`SELECT ${person}, count(*)::int AS total, ${average} AS average
      ${results} GROUP BY s."id" ORDER BY average DESC, s."name" LIMIT 10`,
    prisma.$queryRaw`SELECT ${person}, count(*)::int AS total, ${average} AS average, ${failed}::int AS failed
      ${results} GROUP BY s."id" HAVING ${failed} > 0 ORDER BY ${failed} DESC, average, s."name" LIMIT 20`,
    prisma.$queryRaw`SELECT count(DISTINCT s."id")::int AS students ${results} AND r."grade" = 'F'`,
    prisma.$queryRaw`SELECT count(DISTINCT s."id")::int AS students, count(DISTINCT j."teacherId")::int AS teachers,
      count(DISTINCT j."id")::int AS classes, count(DISTINCT a."subjectId")::int AS "markedToday" ${taking}`,
    prisma.$queryRaw`SELECT j."id", j."code", j."name", t."name" AS teacher, count(DISTINCT e."studentId")::int AS students,
      count(DISTINCT a."studentId")::int AS marked
      ${taking} GROUP BY j."id", t."id" ORDER BY j."code" LIMIT ${MOST}`,
    prisma.$queryRaw`SELECT ${eachGroup}, count(*)::int AS marks, ${attended} AS attended ${current} ${byGroup}`,
    prisma.$queryRaw`SELECT ${eachGroup}, count(*)::int AS results, ${average} AS average, ${passed} AS passed ${results} ${byGroup}`,
    prisma.$queryRaw`SELECT ${eachGroup}, count(DISTINCT s."id")::int AS students, count(DISTINCT j."id")::int AS subjects ${taking} ${byGroup}`,
  ]);

  const gradeCounts = new Map(grades.map(({ grade, count }) => [grade, count]));
  const withRate = ({ attended: part, total, ...row }) => ({ ...row, total, rate: percent(part, total) });
  const round = (value) => (value === null ? null : Math.round(value * 10) / 10);
  const withAverage = (row) => ({ ...row, average: round(row.average) });
  const compare = groupsOf(
    scope,
    takingGroups,
    attendanceGroups.map(({ attended: part, ...row }) => ({ ...row, rate: percent(part, row.marks) })),
    resultGroups.map(({ passed: part, ...row }) => ({ ...withAverage(row), passRate: percent(part, row.results) }))
  );

  return {
    minimumAttendance,
    bucket,
    counts,
    /** Every class, and how much of its register is filled in today. */
    classes,
    /** Subjects, courses, teachers and departments side by side, as far as the caller can see them. */
    compare,
    attendance: {
      total: totals.total,
      late: totals.late,
      absent: totals.total - totals.attended,
      rate: percent(totals.attended, totals.total),
      previousRate: percent(before.attended, before.total),
      trend: trend.map((row) => ({ ...withRate(row), absent: row.total - row.attended })),
      /** Monday is 1. Days without a class are left out. */
      weekdays: weekdays.map(withRate),
      bySubject: compare.subjects
        .filter(({ marks: count }) => count)
        .map(({ id, code, name, marks: total, rate }) => ({ id, code, name, total, rate }))
        .sort((a, b) => a.rate - b.rate)
        .slice(0, MOST),
      belowMinimum: { total: lowCount.students, students: low.map(withRate) },
      /** Students by the share of classes they attend, and the average mark of each group. */
      bands: [90, 75, 60, 0].map((start) => ({ from: start, students: 0, average: null, ...bands.filter((band) => band.from === start).map(withAverage)[0] })),
    },
    results: {
      total: marks.total,
      average: round(marks.average),
      passRate: percent(marks.passed, marks.total),
      grades: GRADES.map((grade) => ({ grade, count: gradeCounts.get(grade) ?? 0 })),
      bySubject: compare.subjects
        .filter(({ results: count }) => count)
        .map(({ id, code, name, results: total, average: mean }) => ({ id, code, name, total, average: mean }))
        .sort((a, b) => b.average - a.average)
        .slice(0, MOST),
      top: top.map(withAverage),
      failing: { total: failingCount.students, students: failing.map(withAverage) },
    },
  };
};

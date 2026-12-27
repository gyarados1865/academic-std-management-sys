import { Prisma } from "@prisma/client";

import { GRADES } from "../lib/grades.js";
import prisma from "../lib/prisma.js";
import { sqlIn } from "../lib/scope.js";

const { sql, empty, raw } = Prisma;
const DAY = 24 * 60 * 60 * 1000;

/** Late still counts as attended. */
const attended = sql`count(*) FILTER (WHERE a."status" <> 'ABSENT')::int`;

const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null);

const bucketFor = (from, to) => {
  const days = (to - from) / DAY;
  if (days <= 31) return "day";
  return days <= 190 ? "week" : "month";
};

const chosen = ({ semesterId, subjectId }) => sql`
  ${semesterId ? sql`AND j."semesterId" = ${semesterId}` : empty}
  ${subjectId ? sql`AND j."id" = ${subjectId}` : empty}`;

/** Every query goes through one of these three, so none can forget the scope. */
const attendanceIn = (scope, filters, from, to) => sql`
  FROM "Attendance" a
  JOIN "Student" s ON s."id" = a."studentId"
  JOIN "Subject" j ON j."id" = a."subjectId"
  JOIN "Department" d ON d."id" = a."departmentId"
  WHERE ${sqlIn(scope, raw("a"))} AND a."date" BETWEEN ${from}::date AND ${to}::date ${chosen(filters)}`;

const resultsIn = (scope, filters) => sql`
  FROM "Result" r
  JOIN "Subject" j ON j."id" = r."subjectId"
  WHERE ${sqlIn(scope, raw("r"))} ${chosen(filters)}`;

/** Everyone who takes a class now, once for each class. */
const takingIn = (scope, filters) => sql`
  FROM "Subject" j
  JOIN "Enrollment" e ON e."subjectId" = j."id" AND e."status" = 'ENROLLED'
  JOIN "Student" s ON s."id" = e."studentId" AND s."isActive"
  LEFT JOIN "Teacher" t ON t."id" = j."teacherId"
  LEFT JOIN "Attendance" a ON a."subjectId" = j."id" AND a."studentId" = e."studentId" AND a."date" = ${filters.today ?? filters.to}::date
  WHERE ${sqlIn(scope)} ${chosen(filters)}`;

/** The minimum a department asks for. A teacher in more than one sees the first. */
const minimumFor = async ({ departmentId, teacherIds }) => {
  const department = await prisma.department.findFirst({
    where: departmentId ? { id: departmentId } : { teachers: { some: { id: { in: teacherIds } } } },
    select: { minimumAttendance: true },
    orderBy: { createdAt: "asc" },
  });
  return department?.minimumAttendance ?? 75;
};

export const getAnalytics = async (scope, filters) => {
  const { from, to } = filters;
  const bucket = bucketFor(from, to);

  const previousTo = new Date(from.getTime() - DAY);
  const previousFrom = new Date(previousTo.getTime() - (to - from));

  const current = attendanceIn(scope, filters, from, to);
  const previous = attendanceIn(scope, filters, previousFrom, previousTo);
  const results = resultsIn(scope, filters);
  const taking = takingIn(scope, filters);
  const belowMinimum = sql`GROUP BY s."id", d."id" HAVING ${attended} * 100.0 / count(*) < d."minimumAttendance"`;

  const [
    minimumAttendance,
    [totals],
    [before],
    trend,
    bySubject,
    low,
    [lowCount],
    [marks],
    grades,
    marksBySubject,
    [counts],
    classes,
  ] = await Promise.all([
    minimumFor(scope),
    prisma.$queryRaw`SELECT count(*)::int AS total, ${attended} AS attended,
      count(*) FILTER (WHERE a."status" = 'LATE')::int AS late ${current}`,
    prisma.$queryRaw`SELECT count(*)::int AS total, ${attended} AS attended ${previous}`,
    prisma.$queryRaw`SELECT to_char(date_trunc(${bucket}, a."date"), 'YYYY-MM-DD') AS date,
      count(*)::int AS total, ${attended} AS attended ${current} GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw`SELECT j."id", j."code", j."name", count(*)::int AS total, ${attended} AS attended
      ${current} GROUP BY j."id" ORDER BY ${attended} * 1.0 / count(*), j."code" LIMIT 50`,
    prisma.$queryRaw`SELECT s."id", s."name", s."registrationNumber", s."photoId", count(*)::int AS total,
      ${attended} AS attended,
      (array_agg(a."status"::text ORDER BY a."date" DESC, a."id"))[1:12] AS recent
      ${current} ${belowMinimum}
      ORDER BY ${attended} * 1.0 / count(*), s."name" LIMIT 20`,
    prisma.$queryRaw`SELECT count(*)::int AS students FROM
      (SELECT 1 ${current} ${belowMinimum}) AS below`,
    prisma.$queryRaw`SELECT count(*)::int AS total, avg(r."marks" / r."totalMarks") * 100 AS average,
      count(*) FILTER (WHERE r."grade" <> 'F')::int AS passed ${results}`,
    prisma.$queryRaw`SELECT r."grade"::text AS grade, count(*)::int AS count ${results} GROUP BY 1`,
    prisma.$queryRaw`SELECT j."id", j."code", j."name", count(*)::int AS total,
      avg(r."marks" / r."totalMarks") * 100 AS average
      ${results} GROUP BY j."id" ORDER BY average DESC, j."code" LIMIT 50`,
    prisma.$queryRaw`SELECT count(DISTINCT s."id")::int AS students, count(DISTINCT j."teacherId")::int AS teachers,
      count(DISTINCT j."id")::int AS classes, count(DISTINCT a."subjectId")::int AS "markedToday" ${taking}`,
    prisma.$queryRaw`SELECT j."id", j."code", j."name", t."name" AS teacher, count(DISTINCT e."studentId")::int AS students,
      count(DISTINCT a."studentId")::int AS marked
      ${taking} GROUP BY j."id", t."id" ORDER BY j."code" LIMIT 50`,
  ]);

  const gradeCounts = new Map(grades.map(({ grade, count }) => [grade, count]));
  const withRate = ({ attended: part, total, ...row }) => ({ ...row, total, rate: percent(part, total) });
  const round = (value) => (value === null ? null : Math.round(value * 10) / 10);

  return {
    minimumAttendance,
    bucket,
    counts,
    /** Every class, and how much of its register is filled in today. */
    classes,
    attendance: {
      total: totals.total,
      late: totals.late,
      absent: totals.total - totals.attended,
      rate: percent(totals.attended, totals.total),
      previousRate: percent(before.attended, before.total),
      trend: trend.map(withRate),
      bySubject: bySubject.map(withRate),
      belowMinimum: { total: lowCount.students, students: low.map(withRate) },
    },
    results: {
      total: marks.total,
      average: round(marks.average),
      passRate: percent(marks.passed, marks.total),
      grades: GRADES.map((grade) => ({ grade, count: gradeCounts.get(grade) ?? 0 })),
      bySubject: marksBySubject.map((row) => ({ ...row, average: round(row.average) })),
    },
  };
};

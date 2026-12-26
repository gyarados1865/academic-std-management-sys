import { Prisma } from "@prisma/client";

import { GRADES } from "../lib/grades.js";
import prisma from "../lib/prisma.js";

const { sql, empty } = Prisma;
const DAY = 24 * 60 * 60 * 1000;

/** Late still counts as attended. */
const attended = sql`count(*) FILTER (WHERE a."status" <> 'ABSENT')::int`;

const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null);

const bucketFor = (from, to) => {
  const days = (to - from) / DAY;
  if (days <= 31) return "day";
  return days <= 190 ? "week" : "month";
};

/** Every query goes through one of these two, so none can forget the owner. */
const attendanceIn = (ownerId, { departmentId, subjectId }, from, to) => sql`
  FROM "Attendance" a
  JOIN "Student" s ON s."id" = a."studentId"
  JOIN "Subject" j ON j."id" = a."subjectId"
  WHERE a."ownerId" = ${ownerId} AND a."date" BETWEEN ${from}::date AND ${to}::date
  ${departmentId ? sql`AND s."departmentId" = ${departmentId}` : empty}
  ${subjectId ? sql`AND a."subjectId" = ${subjectId}` : empty}`;

const resultsIn = (ownerId, { departmentId, subjectId }) => sql`
  FROM "Result" r
  JOIN "Student" s ON s."id" = r."studentId"
  JOIN "Subject" j ON j."id" = r."subjectId"
  WHERE r."ownerId" = ${ownerId}
  ${departmentId ? sql`AND s."departmentId" = ${departmentId}` : empty}
  ${subjectId ? sql`AND r."subjectId" = ${subjectId}` : empty}`;

export const getAnalytics = async (user, filters) => {
  const { id: ownerId, minimumAttendance } = user;
  const { from, to, today = to } = filters;
  const bucket = bucketFor(from, to);

  const previousTo = new Date(from.getTime() - DAY);
  const previousFrom = new Date(previousTo.getTime() - (to - from));

  const current = attendanceIn(ownerId, filters, from, to);
  const previous = attendanceIn(ownerId, filters, previousFrom, previousTo);
  const results = resultsIn(ownerId, filters);
  const belowMinimum = sql`HAVING ${attended} * 100.0 / count(*) < ${minimumAttendance}`;

  const [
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
      ${current} GROUP BY s."id" ${belowMinimum}
      ORDER BY ${attended} * 1.0 / count(*), s."name" LIMIT 20`,
    prisma.$queryRaw`SELECT count(*)::int AS students FROM
      (SELECT 1 ${current} GROUP BY s."id" ${belowMinimum}) AS below`,
    prisma.$queryRaw`SELECT count(*)::int AS total, avg(r."marks" / r."totalMarks") * 100 AS average,
      count(*) FILTER (WHERE r."grade" <> 'F')::int AS passed ${results}`,
    prisma.$queryRaw`SELECT r."grade"::text AS grade, count(*)::int AS count ${results} GROUP BY 1`,
    prisma.$queryRaw`SELECT j."id", j."code", j."name", count(*)::int AS total,
      avg(r."marks" / r."totalMarks") * 100 AS average
      ${results} GROUP BY j."id" ORDER BY average DESC, j."code" LIMIT 50`,
    prisma.$queryRaw`SELECT
      (SELECT count(*)::int FROM "Student" WHERE "ownerId" = ${ownerId}
        AND "isActive" ${filters.departmentId ? sql`AND "departmentId" = ${filters.departmentId}` : empty}) AS students,
      (SELECT count(*)::int FROM "Department" WHERE "ownerId" = ${ownerId}) AS departments,
      (SELECT count(DISTINCT "subjectId")::int FROM "Enrollment"
        WHERE "ownerId" = ${ownerId} AND "status" = 'ENROLLED') AS classes,
      (SELECT count(DISTINCT "subjectId")::int FROM "Attendance"
        WHERE "ownerId" = ${ownerId} AND "date" = ${today}::date) AS "markedToday"`,
    prisma.$queryRaw`SELECT j."id", j."code", j."name", count(DISTINCT e."studentId")::int AS students,
      count(DISTINCT a."studentId")::int AS marked
      FROM "Subject" j
      JOIN "Enrollment" e ON e."subjectId" = j."id" AND e."status" = 'ENROLLED'
      LEFT JOIN "Attendance" a ON a."subjectId" = j."id" AND a."studentId" = e."studentId" AND a."date" = ${today}::date
      WHERE j."ownerId" = ${ownerId} GROUP BY j."id" ORDER BY j."code" LIMIT 50`,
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

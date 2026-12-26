import { conflict } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { buildSampleData } from "../lib/sampleData.js";

/** Children first, so nothing is deleted while another row still points at it. */
const TABLES = [
  "result",
  "attendance",
  "enrollment",
  "subject",
  "semester",
  "course",
  "student",
  "teacher",
  "department",
];

/** Short lists for the dropdowns. */
export const getOptions = async (ownerId) => {
  const where = { ownerId };
  const [departments, courses, semesters, subjects, teachers] = await Promise.all([
    prisma.department.findMany({ where, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.course.findMany({ where, select: { id: true, name: true, code: true, departmentId: true }, orderBy: { name: "asc" } }),
    prisma.semester.findMany({
      where,
      select: { id: true, name: true, number: true, status: true, courseId: true, course: { select: { code: true } } },
      orderBy: [{ course: { name: "asc" } }, { number: "asc" }],
    }),
    prisma.subject.findMany({
      where,
      select: { id: true, name: true, code: true, semesterId: true, openToRequests: true, _count: { select: { enrollments: true } } },
      orderBy: { code: "asc" },
    }),
    prisma.teacher.findMany({ where: { ownerId, isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return { departments, courses, semesters, subjects, teachers };
};

/** Everything the account owns, for the person to keep. */
export const exportWorkspace = async (user) => {
  const records = await Promise.all(
    TABLES.map(async (table) => {
      const rows = await prisma[table].findMany({
        where: { ownerId: user.id },
        omit: { ownerId: true },
        orderBy: { createdAt: "asc" },
      });
      return [table, rows];
    })
  );

  return {
    exportedAt: new Date().toISOString(),
    account: { name: user.name, email: user.email, createdAt: user.createdAt },
    ...Object.fromEntries(records.reverse()),
  };
};

export const clearWorkspace = async (ownerId) => {
  const results = await prisma.$transaction(
    TABLES.map((table) => prisma[table].deleteMany({ where: { ownerId } }))
  );
  return results.reduce((total, { count }) => total + count, 0);
};

export const addSampleData = async (ownerId) => {
  if (await prisma.department.count({ where: { ownerId } })) {
    throw conflict("Sample data can only be added to an empty workspace.");
  }

  const data = buildSampleData(ownerId);
  await prisma.$transaction(
    [...TABLES].reverse().map((table) => prisma[table].createMany({ data: data[table] }))
  );
};

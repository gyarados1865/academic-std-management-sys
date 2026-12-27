import { conflict } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { buildSampleData } from "../lib/sampleData.js";
import { departmentOnly, recordsIn, seesWhole, subjectsIn } from "../lib/scope.js";

/** Children first, so nothing is deleted while another row still points at it. */
const TABLES = [
  "result",
  "attendance",
  "enrollment",
  "subject",
  "student",
  "semester",
  "course",
  "teacher",
];

const departmentFields = { id: true, name: true, code: true, description: true, minimumAttendance: true };

/** The head's own department, with how much is in it. */
export const getOwnDepartment = ({ departmentId }) =>
  prisma.department.findUnique({
    where: { id: departmentId },
    select: {
      ...departmentFields,
      _count: { select: { teachers: { where: { isActive: true } }, students: { where: { isActive: true } }, courses: true, semesters: true, subjects: true, joinRequests: { where: { status: "PENDING" } } } },
    },
  });

export const updateDepartment = ({ departmentId }, body) =>
  prisma.department.update({ where: { id: departmentId }, data: body, select: departmentFields });

/** Short lists for the dropdowns, of the department or of the whole school. A teacher only gets the subjects they teach, and what those are part of. */
export const getOptions = async (scope, user) => {
  const mine = subjectsIn(scope);
  const whole = seesWhole(scope);
  const parents = whole ? mine : { subjects: { some: mine } };
  const [departments, courses, semesters, subjects, teachers] = await Promise.all([
    prisma.department.findMany({
      where: whole ? { ...(scope.departmentId && { id: scope.departmentId }) } : { teachers: { some: { id: { in: scope.teacherIds } } } },
      select: departmentFields,
      orderBy: whole ? { name: "asc" } : { createdAt: "asc" },
    }),
    prisma.course.findMany({ where: whole ? mine : { semesters: { some: parents } }, select: { id: true, name: true, code: true, departmentId: true }, orderBy: { name: "asc" } }),
    prisma.semester.findMany({
      where: parents,
      select: { id: true, name: true, number: true, status: true, openToRequests: true, courseId: true, departmentId: true, course: { select: { code: true } } },
      orderBy: [{ course: { name: "asc" } }, { number: "asc" }],
    }),
    prisma.subject.findMany({
      where: mine,
      select: {
        id: true,
        name: true,
        code: true,
        semesterId: true,
        teacherId: true,
        departmentId: true,
        teacher: { select: { email: true, isActive: true } },
        _count: { select: { enrollments: { where: { status: "ENROLLED", ...recordsIn(scope) } } } },
      },
      orderBy: { code: "asc" },
    }),
    whole ? prisma.teacher.findMany({ where: { ...departmentOnly(scope), isActive: true }, select: { id: true, name: true, departmentId: true }, orderBy: { name: "asc" } }) : [],
  ]);
  const email = user.email.toLowerCase();
  return {
    departments,
    courses,
    semesters,
    // A head of department can teach as well, so the pages have to know which subjects are their own.
    subjects: subjects.map(({ teacher, ...subject }) => ({ ...subject, mine: Boolean(teacher?.isActive) && teacher.email === email })),
    teachers,
  };
};

/** Everything a department keeps, for its head to download. */
export const exportDepartment = async (user, { departmentId }) => {
  const [department, ...records] = await Promise.all([
    prisma.department.findUnique({ where: { id: departmentId }, select: departmentFields }),
    ...TABLES.map(async (table) => [
      table,
      await prisma[table].findMany({ where: { departmentId }, omit: { departmentId: true }, orderBy: { createdAt: "asc" } }),
    ]),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    exportedBy: { name: user.name, email: user.email },
    department,
    ...Object.fromEntries(records.reverse()),
  };
};

export const clearDepartment = async ({ departmentId }) => {
  const results = await prisma.$transaction(
    TABLES.map((table) => prisma[table].deleteMany({ where: { departmentId } }))
  );
  return results.reduce((total, { count }) => total + count, 0);
};

export const addSampleData = async ({ departmentId }) => {
  const where = { departmentId };
  if ((await prisma.course.count({ where })) || (await prisma.teacher.count({ where }))) {
    throw conflict("Sample data can only be added to an empty department.");
  }

  const data = buildSampleData(departmentId);
  await prisma.$transaction(
    [...TABLES].reverse().map((table) => prisma[table].createMany({ data: data[table] }))
  );
};

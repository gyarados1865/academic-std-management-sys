import { Prisma } from "@prisma/client";

/**
 * What the person asking may reach. A head of department has everything in their
 * department, and a teacher the subjects they teach. Every query on records goes
 * through one of these, so none can forget to look.
 */
export const headScope = (departmentId) => ({ departmentId });
export const teacherScope = (teacherIds) => ({ teacherIds });

const pick = ({ departmentId, teacherIds }, forHead, forTeacher) => {
  if (departmentId) return forHead(departmentId);
  // Prisma reads undefined as "no filter", which would open everything.
  if (Array.isArray(teacherIds)) return forTeacher({ in: teacherIds });
  throw new Error("No scope for this request");
};

export const isHead = ({ departmentId }) => Boolean(departmentId);

export const subjectsIn = (scope) =>
  pick(
    scope,
    (departmentId) => ({ departmentId }),
    (teacherId) => ({ teacherId })
  );

/** Enrollments, attendance and results. */
export const recordsIn = (scope) =>
  pick(
    scope,
    (departmentId) => ({ departmentId }),
    (teacherId) => ({ subject: { teacherId } })
  );

export const studentsIn = (scope) =>
  pick(
    scope,
    (departmentId) => ({ departmentId }),
    (teacherId) => ({ enrollments: { some: { status: { not: "DROPPED" }, subject: { teacherId } } } })
  );

/** Courses, semesters and teachers, which only a head can open. */
export const departmentOnly = (scope) =>
  pick(
    scope,
    (departmentId) => ({ departmentId }),
    () => {
      throw new Error("Teachers can't reach this");
    }
  );

/** The same for raw queries. `j` is the Subject, and `row` any table that names its department. */
export const sqlIn = ({ departmentId, teacherIds }, row = Prisma.raw("j")) => {
  if (departmentId) return Prisma.sql`${row}."departmentId" = ${departmentId}`;
  if (Array.isArray(teacherIds)) return Prisma.sql`j."teacherId" = ANY(${teacherIds}::text[])`;
  throw new Error("No scope for this request");
};

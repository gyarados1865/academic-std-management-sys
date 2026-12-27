import { Prisma } from "@prisma/client";

/**
 * What the person asking may reach. A head of department has everything in their
 * department, a teacher the subjects they teach, and an admin may look at the whole
 * school. Every query on records goes through one of these, so none can forget to look.
 */
export const schoolScope = Object.freeze({ everything: true });
export const headScope = (departmentId) => ({ departmentId });
export const teacherScope = (teacherIds) => ({ teacherIds });

const pick = ({ everything, departmentId, teacherIds }, forHead, forTeacher) => {
  // Only the word itself opens every department, never something that was left out.
  if (everything === true) return {};
  if (departmentId) return forHead(departmentId);
  // Prisma reads undefined as "no filter", which would open everything.
  if (Array.isArray(teacherIds)) return forTeacher({ in: teacherIds });
  throw new Error("No scope for this request");
};

export const isSchool = ({ everything }) => everything === true;
/** Heads see their department whole, admins every department. A teacher only sees a part. */
export const seesWhole = (scope) => isSchool(scope) || Boolean(scope.departmentId);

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

/** Courses, semesters and teachers, which are closed to teachers. */
export const departmentOnly = (scope) =>
  pick(
    scope,
    (departmentId) => ({ departmentId }),
    () => {
      throw new Error("Teachers can't reach this");
    }
  );

/** The same for raw queries. `j` is the Subject, and `row` any table that names its department. */
export const sqlIn = ({ everything, departmentId, teacherIds }, row = Prisma.raw("j")) => {
  if (everything === true) return Prisma.sql`TRUE`;
  if (departmentId) return Prisma.sql`${row}."departmentId" = ${departmentId}`;
  if (Array.isArray(teacherIds)) return Prisma.sql`j."teacherId" = ANY(${teacherIds}::text[])`;
  throw new Error("No scope for this request");
};

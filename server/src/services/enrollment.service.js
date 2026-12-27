import { enrolled } from "../lib/notify.js";
import prisma from "../lib/prisma.js";

/**
 * A student is in one semester, and that decides which subjects they take. These
 * keep the two in step, whichever of them changes. Subjects nobody marked yet
 * simply go. Ones with attendance or a result stay, as completed.
 */

const isOver = ({ status }) => status === "COMPLETED";

/** Adds everyone to everything. An enrollment that is already there is left alone. */
const enrollAll = (tx, departmentId, studentIds, subjectIds, status) =>
  tx.enrollment.createMany({
    data: studentIds.flatMap((studentId) => subjectIds.map((subjectId) => ({ departmentId, studentId, subjectId, status }))),
    skipDuplicates: true,
  });

const leaveSemester = async (tx, studentId, semesterId) => {
  const unmarked = { attendances: { none: { studentId } }, results: { none: { studentId } } };
  await tx.enrollment.deleteMany({ where: { studentId, status: "ENROLLED", subject: { semesterId, ...unmarked } } });
  await tx.enrollment.updateMany({ where: { studentId, status: "ENROLLED", subject: { semesterId } }, data: { status: "COMPLETED" } });
};

/** After a student was put in another semester, or in none, or came back to the one they were in. */
export const moveStudent = async (tx, { id: studentId, departmentId, semesterId }, previous) => {
  const moved = previous !== semesterId;
  if (previous && moved) await leaveSemester(tx, studentId, previous);
  if (!semesterId) return;

  const semester = await tx.semester.findUniqueOrThrow({
    where: { id: semesterId, departmentId },
    select: { status: true, subjects: { select: { id: true } } },
  });
  const subjectIds = semester.subjects.map(({ id }) => id);
  const status = isOver(semester) ? "COMPLETED" : "ENROLLED";
  await enrollAll(tx, departmentId, [studentId], subjectIds, status);
  // They may have been in this semester before.
  if (moved) await tx.enrollment.updateMany({ where: { studentId, subjectId: { in: subjectIds }, status: { not: status } }, data: { status } });
};

/** After a subject was added to a semester, or moved to another one. Returns who takes it now. */
export const subjectChanged = async (tx, { id: subjectId, departmentId, semesterId }, before) => {
  if (before) await tx.enrollment.deleteMany({ where: { subjectId, departmentId } });
  const semester = await tx.semester.findUniqueOrThrow({
    where: { id: semesterId, departmentId },
    select: { status: true, students: { where: { isActive: true }, select: { id: true } } },
  });
  const studentIds = semester.students.map(({ id }) => id);
  await enrollAll(tx, departmentId, studentIds, [subjectId], isOver(semester) ? "COMPLETED" : "ENROLLED");
  return isOver(semester) ? [] : studentIds;
};

/** After a semester was finished, or opened again. */
export const semesterChanged = async (tx, semester, before) => {
  if (isOver(semester) === isOver(before)) return;
  const { id: semesterId, departmentId } = semester;
  if (isOver(semester)) {
    await tx.enrollment.updateMany({ where: { departmentId, status: "ENROLLED", subject: { semesterId } }, data: { status: "COMPLETED" } });
  } else {
    await tx.enrollment.updateMany({ where: { departmentId, status: "COMPLETED", subject: { semesterId }, student: { semesterId } }, data: { status: "ENROLLED" } });
  }
};

/** Adds several students to one subject, for those who take it outside their semester. */
export const enrollStudents = async ({ departmentId }, { subjectId, studentIds }) => {
  const { count } = await prisma.enrollment.createMany({
    data: studentIds.map((studentId) => ({ departmentId, subjectId, studentId })),
    skipDuplicates: true,
  });
  if (count) await enrolled({ subjectId, studentIds });
  return count;
};

import { invalid, notFound } from "../lib/errors.js";
import { gradeFor } from "../lib/grades.js";
import { attendanceSaved, enrolled, resultsSaved } from "../lib/notify.js";
import prisma from "../lib/prisma.js";

const isoDay = (date) => date.toISOString().slice(0, 10);

const PAST_DAYS = 11;

const findSubject = async (ownerId, subjectId) => {
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, ownerId },
    select: { id: true, name: true, code: true, semester: { select: { name: true } } },
  });
  if (!subject) throw notFound("Subject");
  return subject;
};

/** Everyone currently taking the subject, in register order. */
const enrolledStudents = (ownerId, subjectId) =>
  prisma.student.findMany({
    where: { ownerId, enrollments: { some: { subjectId, status: "ENROLLED" } } },
    select: { id: true, name: true, registrationNumber: true, photoId: true },
    orderBy: [{ registrationNumber: "asc" }, { id: "asc" }],
  });

const requireEnrolled = async (ownerId, subjectId, studentIds) => {
  const enrolled = await prisma.enrollment.count({
    where: { ownerId, subjectId, status: "ENROLLED", studentId: { in: studentIds } },
  });
  if (enrolled !== studentIds.length) {
    throw invalid([
      { field: "marks", message: "Some of these students are not enrolled in this subject" },
    ]);
  }
};

/** One page of the attendance register: the chosen day plus the classes before it. */
export const getRegister = async (ownerId, { subjectId, date }) => {
  const subject = await findSubject(ownerId, subjectId);

  const past = await prisma.attendance.groupBy({
    by: ["date"],
    where: { ownerId, subjectId, date: { lt: date } },
    orderBy: { date: "desc" },
    take: PAST_DAYS,
  });
  const days = [...past.map((day) => day.date).reverse(), date];

  const [students, marks, totals] = await Promise.all([
    enrolledStudents(ownerId, subjectId),
    prisma.attendance.findMany({
      where: { ownerId, subjectId, date: { gte: days[0], lte: date } },
      select: { studentId: true, date: true, status: true },
    }),
    // Every class except the open one, which the page adds as it is being marked.
    prisma.attendance.groupBy({
      by: ["studentId", "status"],
      where: { ownerId, subjectId, date: { not: date } },
      _count: true,
    }),
  ]);

  const rows = new Map(
    students.map((student) => [student.id, { ...student, marks: {}, attended: 0, classes: 0 }])
  );
  for (const { studentId, date: day, status } of marks) {
    const row = rows.get(studentId);
    if (row) row.marks[isoDay(day)] = status;
  }
  for (const { studentId, status, _count } of totals) {
    const row = rows.get(studentId);
    if (!row) continue;
    row.classes += _count;
    if (status !== "ABSENT") row.attended += _count;
  }

  return { subject, date: isoDay(date), days: days.map(isoDay), students: [...rows.values()] };
};

export const saveRegister = async (ownerId, { subjectId, date, marks }) => {
  // "Tomorrow" in UTC can already be today further east.
  if (date.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    throw invalid([{ field: "date", message: "Attendance can't be marked for a future date" }]);
  }

  await findSubject(ownerId, subjectId);
  await requireEnrolled(ownerId, subjectId, marks.map((mark) => mark.studentId));

  const byStatus = Map.groupBy(marks, (mark) => mark.status);

  await prisma.$transaction([
    ...[...byStatus].map(([status, group]) =>
      prisma.attendance.updateMany({
        where: { ownerId, subjectId, date, studentId: { in: group.map((mark) => mark.studentId) } },
        data: { status },
      })
    ),
    prisma.attendance.createMany({
      data: marks.map((mark) => ({ ...mark, ownerId, subjectId, date })),
      skipDuplicates: true,
    }),
  ]);
  await attendanceSaved(ownerId, { subjectId, date, marks });
};

/** Every enrolled student's marks for one subject, ready to fill in. */
export const getMarksheet = async (ownerId, { subjectId }) => {
  const subject = await findSubject(ownerId, subjectId);

  const [students, results] = await Promise.all([
    enrolledStudents(ownerId, subjectId),
    prisma.result.findMany({
      where: { ownerId, subjectId },
      select: { studentId: true, marks: true, totalMarks: true, grade: true, remarks: true },
    }),
  ]);
  const byStudent = new Map(results.map(({ studentId, ...result }) => [studentId, result]));

  return {
    subject,
    totalMarks: results[0]?.totalMarks ?? 100,
    students: students.map((student) => ({ ...student, result: byStudent.get(student.id) ?? null })),
  };
};

export const saveMarksheet = async (ownerId, { subjectId, totalMarks, marks }) => {
  const tooHigh = marks.find((entry) => entry.marks > totalMarks);
  if (tooHigh) {
    throw invalid([{ field: "marks", message: "Marks cannot be more than the total marks" }]);
  }

  await findSubject(ownerId, subjectId);
  await requireEnrolled(ownerId, subjectId, marks.map((entry) => entry.studentId));

  const results = marks.map(({ studentId, marks: scored }) => ({ studentId, marks: scored, totalMarks, grade: gradeFor(scored, totalMarks) }));
  await prisma.$transaction(
    results.map(({ studentId, ...values }) =>
      prisma.result.upsert({
        where: { ownerId_studentId_subjectId: { ownerId, studentId, subjectId } },
        create: { ...values, ownerId, studentId, subjectId },
        update: values,
      })
    )
  );
  await resultsSaved(ownerId, { subjectId, results });
};

/** Adds several students to a subject. Anyone already on it is left as they are. */
export const enrollStudents = async (ownerId, { subjectId, studentIds }) => {
  const { count } = await prisma.enrollment.createMany({
    data: studentIds.map((studentId) => ({ ownerId, subjectId, studentId })),
    skipDuplicates: true,
  });
  if (count) await enrolled(ownerId, { subjectId, studentIds });
  return count;
};

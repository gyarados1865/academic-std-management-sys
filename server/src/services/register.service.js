import { invalid, notFound } from "../lib/errors.js";
import { gradeFor } from "../lib/grades.js";
import { attendanceSaved, resultsSaved } from "../lib/notify.js";
import prisma from "../lib/prisma.js";
import { subjectsIn } from "../lib/scope.js";

const isoDay = (date) => date.toISOString().slice(0, 10);

const PAST_DAYS = 11;

/** The subject, if it is within reach. Everything after it only needs the subject. */
const findSubject = async (scope, subjectId) => {
  const subject = await prisma.subject.findFirst({
    where: { AND: [{ id: subjectId }, subjectsIn(scope)] },
    select: { id: true, departmentId: true, name: true, code: true, semester: { select: { name: true, course: { select: { code: true } } } }, teacher: { select: { name: true, email: true, isActive: true } }, department: { select: { minimumAttendance: true } } },
  });
  if (!subject) throw notFound("Subject");
  const { departmentId, department, teacher, ...header } = subject;
  return { departmentId, teacher, header: { ...header, teacher: teacher && { name: teacher.name }, minimumAttendance: department.minimumAttendance } };
};

/** Whether someone can mark what they are looking at. A head of department can, in the subjects they teach. Admins only look. */
const teaches = (user, teacher) => user.role !== "admin" && Boolean(teacher?.isActive) && teacher.email === user.email.toLowerCase();

const taking = (subjectId) => ({ isActive: true, enrollments: { some: { subjectId, status: "ENROLLED" } } });

/** Everyone currently taking the subject, in register order. */
const enrolledStudents = (subjectId) =>
  prisma.student.findMany({
    where: taking(subjectId),
    select: { id: true, name: true, registrationNumber: true, photoId: true },
    orderBy: [{ registrationNumber: "asc" }, { id: "asc" }],
  });

const requireEnrolled = async (subjectId, studentIds) => {
  const enrolled = await prisma.student.count({ where: { id: { in: studentIds }, ...taking(subjectId) } });
  if (enrolled !== studentIds.length) {
    throw invalid([
      { field: "marks", message: "Some of these students are not enrolled in this subject" },
    ]);
  }
};

/** One page of the attendance register: the chosen day plus the classes before it. */
export const getRegister = async (scope, { subjectId, date }, user) => {
  const { header: subject, teacher } = await findSubject(scope, subjectId);

  const past = await prisma.attendance.groupBy({
    by: ["date"],
    where: { subjectId, date: { lt: date } },
    orderBy: { date: "desc" },
    take: PAST_DAYS,
  });
  const days = [...past.map((day) => day.date).reverse(), date];

  const [students, marks, totals] = await Promise.all([
    enrolledStudents(subjectId),
    prisma.attendance.findMany({
      where: { subjectId, date: { gte: days[0], lte: date } },
      select: { studentId: true, date: true, status: true },
    }),
    // Every class except the open one, which the page adds as it is being marked.
    prisma.attendance.groupBy({
      by: ["studentId", "status"],
      where: { subjectId, date: { not: date } },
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

  return { subject, canMark: teaches(user, teacher), date: isoDay(date), days: days.map(isoDay), students: [...rows.values()] };
};

export const saveRegister = async (scope, { subjectId, date, marks }) => {
  // "Tomorrow" in UTC can already be today further east.
  if (date.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    throw invalid([{ field: "date", message: "Attendance can't be marked for a future date" }]);
  }

  const { departmentId } = await findSubject(scope, subjectId);
  await requireEnrolled(subjectId, marks.map((mark) => mark.studentId));

  const byStatus = Map.groupBy(marks, (mark) => mark.status);

  await prisma.$transaction([
    ...[...byStatus].map(([status, group]) =>
      prisma.attendance.updateMany({
        where: { subjectId, date, studentId: { in: group.map((mark) => mark.studentId) } },
        data: { status },
      })
    ),
    prisma.attendance.createMany({
      data: marks.map((mark) => ({ ...mark, departmentId, subjectId, date })),
      skipDuplicates: true,
    }),
  ]);
  await attendanceSaved({ subjectId, date, marks });
};

/** Every enrolled student's marks for one subject, ready to fill in. */
export const getMarksheet = async (scope, { subjectId }, user) => {
  const { header: subject, teacher } = await findSubject(scope, subjectId);

  const [students, results] = await Promise.all([
    enrolledStudents(subjectId),
    prisma.result.findMany({
      where: { subjectId },
      select: { studentId: true, marks: true, totalMarks: true, grade: true, remarks: true },
    }),
  ]);
  const byStudent = new Map(results.map(({ studentId, ...result }) => [studentId, result]));

  return {
    subject,
    canMark: teaches(user, teacher),
    totalMarks: results[0]?.totalMarks ?? 100,
    students: students.map((student) => ({ ...student, result: byStudent.get(student.id) ?? null })),
  };
};

export const saveMarksheet = async (scope, { subjectId, totalMarks, marks }) => {
  const tooHigh = marks.find((entry) => entry.marks > totalMarks);
  if (tooHigh) {
    throw invalid([{ field: "marks", message: "Marks cannot be more than the total marks" }]);
  }

  const { departmentId } = await findSubject(scope, subjectId);
  await requireEnrolled(subjectId, marks.map((entry) => entry.studentId));

  const results = marks.map(({ studentId, marks: scored }) => ({ studentId, marks: scored, totalMarks, grade: gradeFor(scored, totalMarks) }));
  await prisma.$transaction(
    results.map(({ studentId, ...values }) =>
      prisma.result.upsert({
        where: { departmentId_studentId_subjectId: { departmentId, studentId, subjectId } },
        create: { ...values, departmentId, studentId, subjectId },
        update: values,
      })
    )
  );
  await resultsSaved({ subjectId, results });
};

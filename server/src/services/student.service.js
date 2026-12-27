import { notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { studentPhotos } from "./photo.service.js";

/**
 * What a student account may see. A record belongs to a student when it holds
 * the address they confirmed. The comparison is exact on purpose: a
 * case-insensitive one treats "_" as any letter, and would open other records.
 */
const recordsOf = (user, where = {}) => ({ ...where, email: user.email.toLowerCase() });

const MAX_DAYS = 600;

const subjectFields = {
  id: true,
  code: true,
  name: true,
  creditHours: true,
  teacher: { select: { name: true } },
  semester: { select: { id: true, name: true, course: { select: { name: true } } } },
};

const presentSubject = ({ id, code, name, creditHours, teacher, semester }) => ({
  id,
  code,
  name,
  creditHours,
  teacher: teacher?.name ?? null,
  semesterId: semester.id,
  semester: semester.name,
  course: semester.course.name,
});

/** Everything in the student portal: who they are, their classes, attendance and results. */
export const getStudentHome = async (user) => {
  const students = await prisma.student.findMany({
    where: recordsOf(user),
    select: {
      id: true,
      name: true,
      registrationNumber: true,
      photoId: true,
      phone: true,
      address: true,
      department: { select: { name: true, minimumAttendance: true, head: { select: { name: true } } } },
      semester: { select: { id: true, name: true, status: true, course: { select: { name: true, code: true } } } },
      enrollments: { select: { status: true, subject: { select: subjectFields } } },
      results: {
        select: { marks: true, totalMarks: true, grade: true, remarks: true, updatedAt: true, subject: { select: subjectFields } },
      },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }, { id: "asc" }],
  });

  const mine = { studentId: { in: students.map(({ id }) => id) } };
  const [counts, days] = await Promise.all([
    prisma.attendance.groupBy({ by: ["studentId", "subjectId", "status"], where: mine, _count: true }),
    prisma.attendance.findMany({
      where: mine,
      select: { id: true, date: true, status: true, subject: { select: subjectFields } },
      orderBy: [{ date: "desc" }, { id: "asc" }],
      take: MAX_DAYS,
    }),
  ]);

  const classes = students.flatMap(({ id: studentId, department, enrollments, results }) => {
    const subjects = new Map([...results, ...enrollments].map(({ subject }) => [subject.id, subject]));
    return [...subjects.values()].map((subject) => {
      const marks = counts.filter((row) => row.studentId === studentId && row.subjectId === subject.id);
      const count = (status) => marks.find((row) => row.status === status)?._count ?? 0;
      const { subject: _, ...result } = results.find((row) => row.subject.id === subject.id) ?? {};
      return {
        ...presentSubject(subject),
        status: enrollments.find((row) => row.subject.id === subject.id)?.status ?? null,
        minimumAttendance: department.minimumAttendance,
        attendance: { present: count("PRESENT"), late: count("LATE"), absent: count("ABSENT") },
        result: result.grade ? result : null,
      };
    });
  });

  return {
    records: students.map(({ department, enrollments: _, results: __, ...record }) => ({
      ...record,
      department: department.name,
      head: department.head?.name ?? null,
    })),
    classes: classes.sort((a, b) => a.code.localeCompare(b.code)),
    days: days.map(({ subject, ...day }) => ({ ...day, subjectId: subject.id, code: subject.code, subject: subject.name })),
  };
};

export const getOwnStudentPhoto = async (user, studentId) => {
  const student = await prisma.student.findFirst({ where: recordsOf(user, { id: studentId }), select: { departmentId: true } });
  if (!student) throw notFound("Photo");
  return studentPhotos.get(student, studentId);
};

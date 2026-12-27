import { conflict, invalid, notFound } from "../lib/errors.js";
import { requestClosed, requestSent } from "../lib/notify.js";
import prisma from "../lib/prisma.js";
import { literal } from "./crud.service.js";
import { studentPhotos } from "./photo.service.js";

/**
 * What a student account may see. A record belongs to a student when it holds
 * the address they confirmed. The comparison is exact on purpose: a
 * case-insensitive one treats "_" as any letter, and would open other records.
 */
export const recordsOf = (user, where = {}) => ({
  ...where,
  email: user.email.toLowerCase(),
  owner: { suspendedAt: null },
});

/** An admin's old classes are closed: nobody could answer the request. */
const takesRequests = { openToRequests: true, owner: { role: "teacher", suspendedAt: null } };

const MAX_DAYS = 600;

const subjectFields = {
  id: true,
  code: true,
  name: true,
  owner: { select: { name: true } },
  teacher: { select: { name: true } },
  semester: { select: { name: true, course: { select: { name: true } } } },
};

const presentSubject = ({ id, code, name, owner, teacher, semester }) => ({
  id,
  code,
  name,
  teacher: teacher?.name ?? owner.name,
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
      department: { select: { name: true } },
      owner: { select: { name: true, minimumAttendance: true } },
      enrollments: { select: { status: true, subject: { select: subjectFields } } },
      results: {
        select: { marks: true, totalMarks: true, grade: true, remarks: true, updatedAt: true, subject: { select: subjectFields } },
      },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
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

  const classes = students.flatMap(({ id: studentId, owner, enrollments, results }) => {
    const subjects = new Map([...results, ...enrollments].map(({ subject }) => [subject.id, subject]));
    return [...subjects.values()].map((subject) => {
      const marks = counts.filter((row) => row.studentId === studentId && row.subjectId === subject.id);
      const count = (status) => marks.find((row) => row.status === status)?._count ?? 0;
      const { subject: _, ...result } = results.find((row) => row.subject.id === subject.id) ?? {};
      return {
        ...presentSubject(subject),
        status: enrollments.find((row) => row.subject.id === subject.id)?.status ?? null,
        minimumAttendance: owner.minimumAttendance,
        attendance: { present: count("PRESENT"), late: count("LATE"), absent: count("ABSENT") },
        result: result.grade ? result : null,
      };
    });
  });

  return {
    records: students.map(({ id, name, registrationNumber, photoId, phone, address, department, owner }) => ({
      id,
      name,
      registrationNumber,
      photoId,
      phone,
      address,
      department: department.name,
      keptBy: owner.name,
    })),
    classes: classes.sort((a, b) => a.code.localeCompare(b.code)),
    days: days.map(({ subject, ...day }) => ({ ...day, subjectId: subject.id, code: subject.code, subject: subject.name })),
  };
};

export const getOwnPhoto = async (user, studentId) => {
  const student = await prisma.student.findFirst({ where: recordsOf(user, { id: studentId }), select: { ownerId: true } });
  if (!student) throw notFound("Photo");
  return studentPhotos.get(student.ownerId, studentId);
};

/** Classes whose teacher takes requests, and where this student stands with each. */
export const findClasses = async (user, { search }) => {
  const contains = search && { contains: literal(search), mode: "insensitive" };
  const subjects = await prisma.subject.findMany({
    where: {
      ...takesRequests,
      ...(contains && {
        OR: [{ name: contains }, { code: contains }, { teacher: { name: contains } }, { owner: { name: contains } }],
      }),
    },
    select: {
      ...subjectFields,
      ownerId: true,
      joinRequests: { where: { userId: user.id }, select: { id: true, status: true } },
      enrollments: { where: { student: recordsOf(user) }, select: { status: true } },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 60,
  });
  const known = await prisma.student.findMany({
    where: recordsOf(user, { ownerId: { in: subjects.map(({ ownerId }) => ownerId) } }),
    select: { ownerId: true },
  });

  return subjects.map(({ ownerId, joinRequests: [request], enrollments, ...subject }) => ({
    ...presentSubject(subject),
    standing: enrollments.some(({ status }) => status === "ENROLLED") ? "ENROLLED" : request && request.status !== "ACCEPTED" ? request.status : null,
    requestId: request?.status === "PENDING" ? request.id : null,
    /** A teacher who has no record of this student yet needs their registration number. */
    isNew: !known.some((student) => student.ownerId === ownerId),
  }));
};

export const listOwnRequests = async (user) => {
  const requests = await prisma.joinRequest.findMany({
    where: { userId: user.id, status: { not: "ACCEPTED" } },
    select: { id: true, status: true, createdAt: true, subject: { select: subjectFields } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return requests.map(({ subject, ...request }) => ({ ...request, subject: presentSubject(subject) }));
};

export const askToJoin = async (user, { subjectId, registrationNumber, gender }) => {
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, ...takesRequests },
    select: { ownerId: true, enrollments: { where: { student: recordsOf(user), status: "ENROLLED" }, select: { id: true } } },
  });
  if (!subject) throw notFound("Class");
  if (subject.enrollments.length) throw conflict("You're already in this class.");

  const known = await prisma.student.count({ where: recordsOf(user, { ownerId: subject.ownerId }) });
  if (!known) {
    const missing = [
      !registrationNumber && { field: "registrationNumber", message: "Registration number is required" },
      !gender && { field: "gender", message: "Gender is required" },
    ].filter(Boolean);
    if (missing.length) throw invalid(missing);
  }

  const where = { subjectId_userId: { subjectId, userId: user.id } };
  const earlier = await prisma.joinRequest.findUnique({ where });
  if (earlier?.status === "PENDING") throw conflict("You've already asked to join this class.");
  if (earlier?.status === "DECLINED") throw conflict("Your request for this class was declined. Ask your teacher about it.");

  const details = known ? { registrationNumber: null, gender: null } : { registrationNumber, gender };
  const { id } = await prisma.joinRequest.upsert({
    where,
    create: { subjectId, userId: user.id, ownerId: subject.ownerId, ...details },
    // They were in the class once and have left it since.
    update: { ...details, status: "PENDING", createdAt: new Date(), decidedAt: null },
  });
  await requestSent(subject.ownerId, { subjectId, user });
  return { id };
};

export const withdrawRequest = async (user, id) => {
  const where = { id, userId: user.id, status: "PENDING" };
  const request = await prisma.joinRequest.findFirst({ where, select: { ownerId: true, subjectId: true } });
  const { count } = await prisma.joinRequest.deleteMany({ where });
  if (!count) throw notFound("Request");
  await requestClosed(request.ownerId, { subjectId: request.subjectId, userId: user.id });
};

import { conflict, notFound } from "../lib/errors.js";
import { enrolled, requestClosed } from "../lib/notify.js";
import prisma from "../lib/prisma.js";
import { passOnAll } from "./profile.service.js";

const studentFields = { id: true, name: true, registrationNumber: true, photoId: true, email: true };

/**
 * Which of the teacher's records a request is about.
 * email: it already holds the student's address. link: the registration number is
 * theirs and the record has no address yet. clash: someone else has that number.
 */
const matchFor = ({ user, registrationNumber }, students) => {
  const byEmail = students.find(({ email }) => email === user.email);
  if (byEmail) return { kind: "email", student: byEmail };
  const byNumber = registrationNumber && students.find((student) => student.registrationNumber === registrationNumber);
  if (byNumber) return { kind: byNumber.email ? "clash" : "link", student: byNumber };
  return { kind: "new", student: null };
};

const possibleRecords = (db, ownerId, requests) =>
  db.student.findMany({
    where: {
      ownerId,
      OR: [{ email: { in: requests.map(({ user }) => user.email) } }, { registrationNumber: { in: requests.map(({ registrationNumber }) => registrationNumber).filter(Boolean) } }],
    },
    select: studentFields,
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
  });

export const listRequests = async (ownerId) => {
  const requests = await prisma.joinRequest.findMany({
    where: { ownerId, status: { not: "ACCEPTED" } },
    select: {
      id: true,
      status: true,
      registrationNumber: true,
      createdAt: true,
      user: { select: { name: true, email: true } },
      subject: { select: { id: true, code: true, name: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
  });
  const students = requests.length ? await possibleRecords(prisma, ownerId, requests) : [];

  return requests.map((request) => {
    const { kind, student } = matchFor(request, students);
    return { ...request, match: { kind, student: student && { id: student.id, name: student.name, registrationNumber: student.registrationNumber } } };
  });
};

export const acceptRequest = async (ownerId, id) => {
  const { studentId, subjectId, userId } = await prisma.$transaction(async (tx) => {
    const request = await tx.joinRequest.findFirst({
      where: { id, ownerId, status: { not: "ACCEPTED" } },
      include: {
        user: { select: { id: true, name: true, email: true, role: true, phone: true, address: true, photoId: true } },
        subject: { select: { semester: { select: { course: { select: { departmentId: true } } } } } },
      },
    });
    if (!request) throw notFound("Request");
    const { user, subjectId, registrationNumber, gender } = request;
    if (user.role !== "student") throw conflict(`${user.name} no longer has a student account.`);

    let { kind, student } = matchFor(request, await possibleRecords(tx, ownerId, [request]));
    if (kind === "clash") {
      throw conflict(`${registrationNumber} belongs to ${student.name}, whose record has another email address. If it's the same person, change the address on the record first.`);
    }
    if (kind === "link") {
      await tx.student.update({ where: { id: student.id, ownerId }, data: { email: user.email } });
    }
    if (kind === "new") {
      if (!registrationNumber || !gender) throw conflict("This student isn't in your records any more. Add them first, with the same email address.");
      student = await tx.student.create({
        data: {
          ownerId,
          name: user.name,
          email: user.email,
          registrationNumber,
          gender,
          departmentId: request.subject.semester.course.departmentId,
        },
      });
    }

    await passOnAll(tx, user, student.id);

    await tx.enrollment.upsert({
      where: { ownerId_studentId_subjectId: { ownerId, studentId: student.id, subjectId } },
      create: { ownerId, studentId: student.id, subjectId },
      update: { status: "ENROLLED" },
    });
    await tx.joinRequest.update({ where: { id }, data: { status: "ACCEPTED", decidedAt: new Date() } });
    return { studentId: student.id, subjectId, userId: request.userId };
  });
  await requestClosed(ownerId, { subjectId, userId });
  await enrolled(ownerId, { subjectId, studentIds: [studentId] });
  return { studentId };
};

export const declineRequest = async (ownerId, id) => {
  const where = { id, ownerId, status: "PENDING" };
  const request = await prisma.joinRequest.findFirst({ where, select: { subjectId: true, userId: true } });
  const { count } = await prisma.joinRequest.updateMany({ where, data: { status: "DECLINED", decidedAt: new Date() } });
  if (!count) throw notFound("Request");
  await requestClosed(ownerId, { ...request, declined: true });
};

export const setOpen = async (ownerId, { subjectIds, open }) => {
  const { count } = await prisma.subject.updateMany({ where: { ownerId, id: { in: subjectIds } }, data: { openToRequests: open } });
  return count;
};

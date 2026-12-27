import { conflict, invalid, notFound } from "../lib/errors.js";
import { requestAccepted, requestClosed, requestSent } from "../lib/notify.js";
import prisma from "../lib/prisma.js";
import { moveStudent } from "./enrollment.service.js";
import { passOnAll } from "./profile.service.js";

/**
 * How people get into a department. A student asks to be enrolled in a semester,
 * and a teacher to join the staff. The head of department decides.
 */

/** Someone has to be there to answer. */
const headed = { head: { is: { role: "hod", approval: "APPROVED", suspendedAt: null } } };
const enrolling = { openToRequests: true, status: { not: "COMPLETED" } };

const mine = (user) => ({ email: user.email.toLowerCase() });

const semesterFields = { id: true, name: true, number: true, status: true };
const placeFields = {
  department: { select: { id: true, name: true, code: true } },
  semester: { select: { ...semesterFields, course: { select: { id: true, name: true, code: true } } } },
};

/** The one request an account can have, or nothing. */
export const getOwnRequest = (user) =>
  prisma.joinRequest.findUnique({ where: { userId: user.id }, select: { id: true, status: true, createdAt: true, ...placeFields } });

/** Every department that enrolls students, down to the subjects of each semester and who teaches them. */
export const listProgrammes = async (user) => {
  const departments = await prisma.department.findMany({
    where: { ...headed, semesters: { some: enrolling } },
    select: {
      id: true,
      name: true,
      code: true,
      description: true,
      head: { select: { name: true } },
      students: { where: mine(user), select: { id: true } },
      courses: {
        where: { semesters: { some: enrolling } },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          code: true,
          durationYears: true,
          semesters: {
            where: enrolling,
            orderBy: { number: "asc" },
            select: { ...semesterFields, subjects: { orderBy: { code: "asc" }, select: { id: true, name: true, code: true, creditHours: true, teacher: { select: { name: true } } } } },
          },
        },
      },
    },
    orderBy: { name: "asc" },
    take: 100,
  });

  return departments.map(({ head, students, courses, ...department }) => ({
    ...department,
    head: head.name,
    /** They already have a record here, so nothing more needs asking. */
    known: students.length > 0,
    courses: courses.map(({ semesters, ...course }) => ({
      ...course,
      semesters: semesters.map(({ subjects, ...semester }) => ({ ...semester, subjects: subjects.map(({ teacher, ...subject }) => ({ ...subject, teacher: teacher?.name ?? null })) })),
    })),
  }));
};

/** Departments a teacher can ask to join. */
export const listDepartments = async () => {
  const departments = await prisma.department.findMany({
    where: headed,
    select: { id: true, name: true, code: true, description: true, head: { select: { name: true } } },
    orderBy: { name: "asc" },
    take: 100,
  });
  return departments.map(({ head, ...department }) => ({ ...department, head: head.name }));
};

const ask = async (user, { departmentId, semesterId = null, gender = null }) => {
  const earlier = await prisma.joinRequest.findUnique({ where: { userId: user.id } });
  if (earlier?.status === "PENDING") throw conflict("You already have a request waiting. Withdraw it to ask for something else.");
  if (earlier?.departmentId === departmentId && earlier.semesterId === semesterId) {
    throw conflict("This request was declined. Ask the head of department about it.");
  }

  const request = { departmentId, semesterId, gender };
  await prisma.joinRequest.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...request },
    update: { ...request, status: "PENDING", createdAt: new Date(), decidedAt: null },
  });
  await requestSent(user);
  return getOwnRequest(user);
};

export const askToEnroll = async (user, { semesterId, gender }) => {
  const semester = await prisma.semester.findFirst({
    where: { id: semesterId, ...enrolling, department: headed },
    select: { departmentId: true, department: { select: { students: { where: mine(user), select: { semesterId: true } } } } },
  });
  if (!semester) throw notFound("Semester");
  const [record] = semester.department.students;
  if (record?.semesterId === semesterId) throw conflict("You're already in this semester.");
  if (!record && !gender) throw invalid([{ field: "gender", message: "Gender is required" }]);
  return ask(user, { departmentId: semester.departmentId, semesterId, gender: record ? null : gender });
};

export const askToTeach = async (user, { departmentId }) => {
  const department = await prisma.department.findFirst({
    where: { id: departmentId, ...headed },
    select: { teachers: { where: mine(user), select: { id: true } } },
  });
  if (!department) throw notFound("Department");
  if (department.teachers.length) throw conflict("You're already in this department.");
  return ask(user, { departmentId });
};

export const withdrawRequest = async (user) => {
  const { count } = await prisma.joinRequest.deleteMany({ where: { userId: user.id, status: "PENDING" } });
  if (!count) throw notFound("Request");
  await requestClosed(user.id);
};

// --- The head of department's side

const isTeacher = ({ semesterId }) => !semesterId;

const requestFields = {
  id: true,
  status: true,
  createdAt: true,
  semesterId: true,
  gender: true,
  user: { select: { id: true, name: true, email: true, role: true, phone: true, address: true, photoId: true } },
  semester: placeFields.semester,
  department: placeFields.department,
};

/** "BSCS-26-" for students of a course, "CS-T-" for the teachers of a department. */
const prefixFor = (request) =>
  (isTeacher(request) ? `${request.department.code}-T-` : `${request.semester.course.code}-${String(new Date().getUTCFullYear()).slice(2)}-`).toUpperCase().replace(/\s+/g, "");

/** Hands out the next free number after the highest one in use: "BSCS-26-014". */
const numbering = async (departmentId, prefixes) => {
  const startsWith = [...new Set(prefixes)];
  const [students, teachers] = await Promise.all([
    prisma.student.findMany({ where: { departmentId, OR: startsWith.map((prefix) => ({ registrationNumber: { startsWith: prefix } })) }, select: { registrationNumber: true } }),
    prisma.teacher.findMany({ where: { departmentId, OR: startsWith.map((prefix) => ({ employeeId: { startsWith: prefix } })) }, select: { employeeId: true } }),
  ]);
  const taken = [...students.map((row) => row.registrationNumber), ...teachers.map((row) => row.employeeId)];
  const highest = new Map(startsWith.map((prefix) => [prefix, 0]));
  for (const prefix of startsWith) {
    for (const number of taken) {
      const rest = number.startsWith(prefix) ? number.slice(prefix.length) : "";
      if (/^\d{1,6}$/.test(rest)) highest.set(prefix, Math.max(highest.get(prefix), Number(rest)));
    }
  }
  return (prefix) => {
    highest.set(prefix, highest.get(prefix) + 1);
    return `${prefix}${String(highest.get(prefix)).padStart(3, "0")}`;
  };
};

export const listRequests = async ({ departmentId }) => {
  const requests = await prisma.joinRequest.findMany({
    where: { departmentId },
    select: requestFields,
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    take: 200,
  });
  const emails = { in: requests.map(({ user }) => user.email) };
  const [students, teachers, next] = await Promise.all([
    prisma.student.findMany({ where: { departmentId, email: emails }, select: { id: true, name: true, email: true, registrationNumber: true, semester: { select: { name: true } } } }),
    prisma.teacher.findMany({ where: { departmentId, email: emails }, select: { id: true, name: true, email: true, employeeId: true } }),
    numbering(departmentId, requests.map(prefixFor)),
  ]);

  return requests.map((request) => {
    const { user, semester, id, status, createdAt } = request;
    const kind = isTeacher(request) ? "teacher" : "student";
    const record = (kind === "teacher" ? teachers : students).find(({ email }) => email === user.email);
    return {
      id,
      kind,
      status,
      createdAt,
      user: { name: user.name, email: user.email },
      semester,
      /** Their record in this department, if there is one already. */
      record: record ? { id: record.id, name: record.name, number: record.registrationNumber ?? record.employeeId, semester: record.semester?.name ?? null } : null,
      suggestedNumber: record ? null : next(prefixFor(request)),
    };
  });
};

const numberWords = {
  student: { field: "registrationNumber", label: "roll number" },
  teacher: { field: "employeeId", label: "employee ID" },
};

/** Their record: the one with their address, or the one with this number and no address yet, or a new one. */
const findOrAdd = async (tx, request, number) => {
  const { user, departmentId, gender } = request;
  const model = isTeacher(request) ? "teacher" : "student";
  const { field, label } = numberWords[model];
  const known = await tx[model].findFirst({ where: { departmentId, email: user.email.toLowerCase() } });
  if (known) return known;

  if (!number) throw invalid([{ field: "number", message: `Give them ${model === "teacher" ? "an" : "a"} ${label}` }]);
  const holder = await tx[model].findFirst({ where: { departmentId, [field]: number } });
  if (holder?.email) throw conflict(`${number} belongs to ${holder.name}.`, [{ field: "number", message: `Belongs to ${holder.name}` }]);
  if (holder) return tx[model].update({ where: { id: holder.id, departmentId }, data: { email: user.email.toLowerCase() } });
  if (model === "student" && !gender) throw conflict("Their record is gone. Ask them to send the request again.");
  return tx[model].create({
    data: { departmentId, name: user.name, email: user.email.toLowerCase(), [field]: number, ...(model === "student" && { gender }) },
  });
};

export const acceptRequest = async ({ departmentId }, id, { number }) => {
  const accepted = await prisma.$transaction(async (tx) => {
    const request = await tx.joinRequest.findFirst({ where: { id, departmentId }, select: { ...requestFields, departmentId: true } });
    if (!request) throw notFound("Request");
    const { user, semesterId } = request;
    const role = isTeacher(request) ? "teacher" : "student";
    if (user.role !== role) throw conflict(`${user.name} no longer has a ${role} account.`);

    // Gone first, so accepting twice at once does it only once.
    const { count } = await tx.joinRequest.deleteMany({ where: { id, departmentId } });
    if (!count) throw notFound("Request");

    const record = await findOrAdd(tx, request, number);
    await passOnAll(tx, user, record.id);
    if (role === "teacher") {
      await tx.teacher.update({ where: { id: record.id, departmentId }, data: { isActive: true } });
    } else {
      const student = await tx.student.update({ where: { id: record.id, departmentId }, data: { semesterId, isActive: true } });
      await moveStudent(tx, student, record.semesterId);
    }
    return { kind: role, recordId: record.id, userId: user.id };
  });
  await requestAccepted(accepted);
  return { kind: accepted.kind, id: accepted.recordId };
};

export const declineRequest = async ({ departmentId }, id) => {
  const where = { id, departmentId, status: "PENDING" };
  const request = await prisma.joinRequest.findFirst({ where, select: { userId: true } });
  const { count } = await prisma.joinRequest.updateMany({ where, data: { status: "DECLINED", decidedAt: new Date() } });
  if (!count) throw notFound("Request");
  await requestClosed(request.userId, { declined: true });
};

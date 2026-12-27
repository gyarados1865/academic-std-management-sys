import { AppError, conflict, notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { semesterFields, taking } from "../lib/records.js";
import { literal } from "./crud.service.js";
import { listRequests } from "./joining.service.js";

const DAY = 24 * 60 * 60 * 1000;

/** What an admin sees of an account. */
const userFields = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  role: true,
  approval: true,
  suspendedAt: true,
  photoId: true,
  createdAt: true,
  department: { select: { id: true, name: true, code: true } },
  sessions: { select: { updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 1 },
};

const present = ({ sessions, ...user }) => ({
  ...user,
  lastSeenAt: sessions[0]?.updatedAt ?? null,
});

/** Every account is in exactly one of these, checked from the top. */
const statusWhere = {
  suspended: { suspendedAt: { not: null } },
  disapproved: { suspendedAt: null, approval: "DISAPPROVED" },
  unconfirmed: { suspendedAt: null, approval: { not: "DISAPPROVED" }, emailVerified: false },
  waiting: { suspendedAt: null, approval: "PENDING", emailVerified: true },
  active: { suspendedAt: null, approval: "APPROVED", emailVerified: true },
};

export const listUsers = async ({ page, limit, search, role, status, sortBy, sortOrder }) => {
  const where = {
    ...(status && statusWhere[status]),
    ...(role && { role }),
    ...(search && {
      OR: [
        { name: { contains: literal(search), mode: "insensitive" } },
        { email: { contains: literal(search), mode: "insensitive" } },
      ],
    }),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: userFields,
      orderBy: [{ [sortBy]: sortOrder }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    data: users.map(present),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getUser = async (id) => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...userFields,
      activities: {
        select: { id: true, action: true, resource: true, count: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });
  if (!user) throw notFound("User");
  return present(user);
};

const place = { department: { select: { id: true, name: true, code: true } }, photoId: true, isActive: true };

/** Where someone studies or teaches. Departments keep their own records, so there can be more than one. */
export const getUserWithRecords = async (id) => {
  const user = await getUser(id);
  const where = { email: user.email.toLowerCase() };
  const orderBy = { createdAt: "asc" };
  const [students, teachers, request] = await Promise.all([
    prisma.student.findMany({ where, orderBy, select: { id: true, name: true, registrationNumber: true, semester: semesterFields, ...place, _count: taking } }),
    prisma.teacher.findMany({ where, orderBy, select: { id: true, name: true, employeeId: true, designation: true, ...place, subjects: { orderBy: { code: "asc" }, select: { id: true, code: true, name: true } } } }),
    prisma.joinRequest.findUnique({ where: { userId: id }, select: { status: true, createdAt: true, department: place.department, semester: semesterFields } }),
  ]);
  return { ...user, students, teachers, request };
};

/** Admins cannot lock themselves out, which also means one admin always remains. */
const refuseSelf = (admin, id) => {
  if (admin.id === id) {
    throw new AppError(400, "OWN_ACCOUNT", "You can't do this to your own account.");
  }
};

export const updateUser = async (admin, id, { role, approval, suspended }) => {
  refuseSelf(admin, id);
  const before = await getUser(id);

  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      // Making someone an admin says yes to the account as well.
      data: { role, approval: approval ?? (role === "admin" ? "APPROVED" : undefined), ...(suspended !== undefined && { suspendedAt: suspended ? new Date() : null }) },
    }),
    ...(suspended ? [prisma.session.deleteMany({ where: { userId: id } })] : []),
    // A new role is a new start: nobody keeps a department, or a place in the queue for one.
    // Becoming a head goes the other way round, by being given a department.
    ...(role && role !== before.role
      ? [prisma.department.updateMany({ where: { headId: id }, data: { headId: null } }), prisma.joinRequest.deleteMany({ where: { userId: id } })]
      : []),
  ]);

  return { before, user: await getUser(id) };
};

export const signOutUser = async (admin, id) => {
  refuseSelf(admin, id);
  await getUser(id);
  const { count } = await prisma.session.deleteMany({ where: { userId: id } });
  return count;
};

export const deleteUser = async (admin, id) => {
  refuseSelf(admin, id);
  await getUser(id);
  await prisma.user.delete({ where: { id } });
};

const accountFields = { id: true, name: true, email: true, role: true, approval: true, emailVerified: true, suspendedAt: true, photoId: true, createdAt: true };

/** The front page of the admin portal: how many people, how much is kept, who is new. */
export const getOverview = async () => {
  const week = new Date(Date.now() - 7 * DAY);
  const [roles, [totals], waiting, newest] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], where: statusWhere.active, _count: true }),
    prisma.$queryRaw`SELECT
      (SELECT count(*)::int FROM "User" WHERE "createdAt" >= ${week}) AS "newUsers",
      (SELECT count(DISTINCT "userId")::int FROM "Activity" WHERE "createdAt" >= ${week}) AS "activeUsers",
      (SELECT count(*)::int FROM "User" WHERE "suspendedAt" IS NOT NULL) AS suspended,
      (SELECT count(*)::int FROM "Department") AS departments,
      (SELECT count(*)::int FROM "Department" WHERE "headId" IS NULL) AS headless,
      (SELECT count(*)::int FROM "Subject") AS classes,
      (SELECT count(*)::int FROM "Attendance") AS attendances,
      (SELECT count(*)::int FROM "Result") AS results,
      (SELECT count(*)::int FROM "User"
        WHERE "approval" = 'PENDING' AND "emailVerified" AND "suspendedAt" IS NULL) AS waiting`,
    prisma.user.findMany({ where: statusWhere.waiting, select: accountFields, orderBy: { createdAt: "asc" }, take: 6 }),
    prisma.user.findMany({ where: { NOT: statusWhere.waiting }, select: accountFields, orderBy: { createdAt: "desc" }, take: 6 }),
  ]);
  const count = (role) => roles.find((row) => row.role === role)?._count ?? 0;
  return { people: { student: count("student"), teacher: count("teacher"), hod: count("hod"), admin: count("admin") }, totals, waiting, newest };
};

const personFields = { id: true, name: true, email: true, photoId: true, suspendedAt: true };
const departmentFields = {
  id: true,
  name: true,
  code: true,
  createdAt: true,
  head: { select: personFields },
  _count: { select: { students: true, teachers: true, courses: true, subjects: true } },
};
const presentDepartment = ({ _count: totals, ...department }) => ({ ...department, totals });

/** Every department with its head and how much it keeps, and the teachers who could become one. */
export const listDepartments = async () => {
  const [departments, teachers] = await Promise.all([
    prisma.department.findMany({ select: departmentFields, orderBy: { name: "asc" } }),
    prisma.user.findMany({ where: { ...statusWhere.active, role: "teacher" }, select: personFields, orderBy: [{ name: "asc" }, { id: "asc" }], take: 1000 }),
  ]);
  const staff = await prisma.teacher.findMany({
    where: { isActive: true, email: { in: teachers.map(({ email }) => email) } },
    select: { email: true, departmentId: true },
  });
  const places = Map.groupBy(staff, ({ email }) => email);
  return {
    departments: departments.map(presentDepartment),
    teachers: teachers.map((teacher) => ({ ...teacher, departmentIds: (places.get(teacher.email) ?? []).map(({ departmentId }) => departmentId) })),
  };
};

/** One department from top to bottom: its head, its teachers, and its courses down to who teaches what. */
export const getDepartment = async (id) => {
  const { description, minimumAttendance, courses, teachers, ...department } = await prisma.department
    .findUniqueOrThrow({
      where: { id },
      select: {
        ...departmentFields,
        description: true,
        minimumAttendance: true,
        teachers: { orderBy: { name: "asc" }, select: { id: true, name: true, email: true, employeeId: true, designation: true, photoId: true, isActive: true, _count: { select: { subjects: true } } } },
        courses: {
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            code: true,
            semesters: {
              orderBy: { number: "asc" },
              select: {
                id: true,
                name: true,
                number: true,
                status: true,
                _count: { select: { students: { where: { isActive: true } } } },
                subjects: { orderBy: { code: "asc" }, select: { id: true, name: true, code: true, creditHours: true, teacher: { select: { id: true, name: true } }, _count: taking } },
              },
            },
          },
        },
      },
    })
    .catch((error) => {
      throw error.code === "P2025" ? notFound("Department") : error;
    });
  return { ...presentDepartment(department), description, minimumAttendance, teachers, courses, requests: await listRequests({ departmentId: id }) };
};

const findDepartment = async (id) => {
  const department = await prisma.department.findUnique({ where: { id }, select: departmentFields });
  if (!department) throw notFound("Department");
  return presentDepartment(department);
};

/**
 * A head is always a teacher who was given a department. The role comes with the
 * department, and goes back to teacher when someone else takes over.
 */
const setHead = async (tx, id, headId) => {
  // Two admins choosing at the same time take turns.
  const [{ headId: before }] = await tx.$queryRaw`SELECT "headId" FROM "Department" WHERE "id" = ${id} FOR UPDATE`;
  if (before === headId) return;

  if (headId) {
    const { count } = await tx.user.updateMany({ where: { id: headId, role: "teacher", ...statusWhere.active }, data: { role: "hod" } });
    if (!count) throw conflict("Choose an approved teacher who isn't the head of another department.", [{ field: "headId", message: "Choose an approved teacher" }]);
    await tx.joinRequest.deleteMany({ where: { userId: headId } });
  }
  if (before) await tx.user.updateMany({ where: { id: before, role: "hod" }, data: { role: "teacher" } });
  await tx.department.update({ where: { id }, data: { headId } });
};

/** The database tells "Physics" from "physics". People don't. */
const refuseTwin = async (name, id) => {
  if (name === undefined) return;
  const twin = await prisma.department.findFirst({ where: { name: { equals: literal(name), mode: "insensitive" }, NOT: { id } }, select: { name: true } });
  if (twin) throw conflict(`There already is a department called ${twin.name}.`, [{ field: "name", message: "Already the name of a department" }]);
};

export const createDepartment = async ({ headId, ...body }) => {
  await refuseTwin(body.name);
  const id = await prisma.$transaction(async (tx) => {
    const department = await tx.department.create({ data: body, select: { id: true } });
    if (headId) await setHead(tx, department.id, headId);
    return department.id;
  });
  return findDepartment(id);
};

/** Renames a department, gives it to another teacher, or leaves it without a head for now. */
export const updateDepartment = async (id, { headId, ...body }) => {
  const before = await findDepartment(id);
  await refuseTwin(body.name, id);
  await prisma.$transaction(async (tx) => {
    if (Object.keys(body).length) await tx.department.update({ where: { id }, data: body });
    if (headId !== undefined) await setHead(tx, id, headId);
  });
  return { before, department: await findDepartment(id) };
};

/** Only an empty one. What a department keeps is not an admin's to throw away. */
export const deleteDepartment = async (id) => {
  const department = await findDepartment(id);
  if (Object.values(department.totals).some(Boolean)) throw conflict("This department still has records. Its head has to clear them first.");
  await prisma.$transaction(async (tx) => {
    await setHead(tx, id, null);
    await tx.department.delete({ where: { id } });
  });
  return department;
};

export const getActivity = async ({ days }) => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const since = new Date(today.getTime() - (days - 1) * DAY);

  const [[totals], daily, actions, recent] = await Promise.all([
    prisma.$queryRaw`SELECT
      (SELECT count(*)::int FROM "User") AS users,
      (SELECT count(*)::int FROM "User" WHERE "createdAt" >= ${since}) AS "newUsers",
      (SELECT count(*)::int FROM "User" WHERE "suspendedAt" IS NOT NULL) AS suspended,
      (SELECT count(DISTINCT "userId")::int FROM "Activity" WHERE "createdAt" >= ${since}) AS "activeUsers"`,
    prisma.$queryRaw`SELECT to_char(day, 'YYYY-MM-DD') AS date,
      (SELECT count(DISTINCT "userId")::int FROM "Activity"
        WHERE "createdAt" >= day AND "createdAt" < day + interval '1 day') AS active,
      (SELECT count(*)::int FROM "User"
        WHERE "createdAt" >= day AND "createdAt" < day + interval '1 day') AS "signUps"
      FROM generate_series(${since}::timestamp, ${today}::timestamp, interval '1 day') AS day
      ORDER BY day`,
    prisma.$queryRaw`SELECT "action", "resource", sum("count")::int AS count FROM "Activity"
      WHERE "createdAt" >= ${since} GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20`,
    prisma.activity.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        action: true,
        resource: true,
        count: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return { days, totals, daily, actions, recent };
};

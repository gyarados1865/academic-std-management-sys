import { AppError, conflict, notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { literal } from "./crud.service.js";

const DAY = 24 * 60 * 60 * 1000;

/** Account details and totals only. Admins never see the records of a department. */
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

/** Every department with its head and how much it keeps, and the heads who have none yet. */
export const listDepartments = async () => {
  const [departments, free] = await Promise.all([
    prisma.department.findMany({ select: departmentFields, orderBy: { name: "asc" } }),
    prisma.user.findMany({ where: { ...statusWhere.active, role: "hod", department: null }, select: personFields, orderBy: { name: "asc" } }),
  ]);
  return { departments: departments.map(presentDepartment), free };
};

const findDepartment = async (id) => {
  const department = await prisma.department.findUnique({ where: { id }, select: departmentFields });
  if (!department) throw notFound("Department");
  return presentDepartment(department);
};

/** Hands a department to someone else, or leaves it without a head for now. */
export const appointHead = async (id, { headId }) => {
  const before = await findDepartment(id);
  if (headId) {
    const head = await prisma.user.findFirst({ where: { id: headId, role: "hod", ...statusWhere.active }, select: { department: { select: { id: true, name: true } } } });
    if (!head) throw conflict("Only an approved head of department account can be given a department.");
    if (head.department && head.department.id !== id) throw conflict(`They already run ${head.department.name}.`);
  }
  await prisma.department.update({ where: { id }, data: { headId } });
  return { before, department: await findDepartment(id) };
};

/** Only an empty one. What a department keeps is not an admin's to throw away. */
export const deleteDepartment = async (id) => {
  const { totals } = await findDepartment(id);
  if (Object.values(totals).some(Boolean)) throw conflict("This department still has records. Its head has to clear them first.");
  await prisma.department.delete({ where: { id } });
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

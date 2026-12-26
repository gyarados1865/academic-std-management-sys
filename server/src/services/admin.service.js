import { AppError, notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { literal } from "./crud.service.js";

const DAY = 24 * 60 * 60 * 1000;

/** Account details and totals only. Admins never see what is inside a workspace. */
const userFields = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  role: true,
  suspendedAt: true,
  createdAt: true,
  _count: { select: { students: true, subjects: true, attendances: true, results: true } },
  sessions: { select: { updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 1 },
};

const present = ({ sessions, _count, ...user }) => ({
  ...user,
  lastSeenAt: sessions[0]?.updatedAt ?? null,
  records: _count,
});

const statusWhere = {
  active: { suspendedAt: null, emailVerified: true },
  suspended: { suspendedAt: { not: null } },
  unconfirmed: { emailVerified: false },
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

export const updateUser = async (admin, id, { role, suspended }) => {
  refuseSelf(admin, id);
  await getUser(id);

  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: { role, ...(suspended !== undefined && { suspendedAt: suspended ? new Date() : null }) },
    }),
    ...(suspended ? [prisma.session.deleteMany({ where: { userId: id } })] : []),
  ]);

  return getUser(id);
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

/** The front page of the admin portal: how many people, how much is kept, who is new. */
export const getOverview = async () => {
  const week = new Date(Date.now() - 7 * DAY);
  const [roles, [totals], newest] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], _count: true }),
    prisma.$queryRaw`SELECT
      (SELECT count(*)::int FROM "User" WHERE "createdAt" >= ${week}) AS "newUsers",
      (SELECT count(DISTINCT "userId")::int FROM "Activity" WHERE "createdAt" >= ${week}) AS "activeUsers",
      (SELECT count(*)::int FROM "User" WHERE "suspendedAt" IS NOT NULL) AS suspended,
      (SELECT count(*)::int FROM "User" WHERE NOT "emailVerified") AS unconfirmed,
      (SELECT count(*)::int FROM "Subject") AS classes,
      (SELECT count(*)::int FROM "Attendance") AS attendances,
      (SELECT count(*)::int FROM "Result") AS results,
      (SELECT count(*)::int FROM "JoinRequest" WHERE "status" = 'PENDING') AS requests`,
    prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, emailVerified: true, suspendedAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);
  const count = (role) => roles.find((row) => row.role === role)?._count ?? 0;
  return { people: { teacher: count("teacher"), student: count("student"), admin: count("admin") }, ...totals, newest };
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

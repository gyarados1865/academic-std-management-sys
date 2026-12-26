import { sendEmail } from "./email.js";
import { env } from "../config/env.js";
import { inBackground } from "./background.js";
import prisma from "./prisma.js";

const DAY = 24 * 60 * 60 * 1000;

/** Old registers can be filled in later. Only recent classes are news. */
const RECENT = 14 * DAY;

/** A few classes in, one absence is already half of them. Wait until a percentage means something. */
const ENOUGH_CLASSES = 4;

/**
 * Each notification has a key that names what it is about, and one person has at
 * most one per key. Saving the same register twice therefore says nothing new, a
 * changed mark replaces what was said before, and `null` takes it back.
 */
const put = async (entries) => {
  if (!entries.length) return;
  const about = { OR: entries.map(({ userId, key }) => ({ userId, key })) };
  const before = await prisma.notification.findMany({ where: about, select: { userId: true, key: true, title: true, body: true } });
  const isSame = ({ userId, key, title, body = null }) =>
    before.some((old) => old.userId === userId && old.key === key && old.title === title && old.body === body);

  const changed = entries.filter((entry) => !isSame(entry));
  const outdated = changed.filter(({ userId, key }) => before.some((old) => old.userId === userId && old.key === key));
  const fresh = changed.filter(({ title }) => title);
  await prisma.$transaction([
    ...(outdated.length ? [prisma.notification.deleteMany({ where: { OR: outdated.map(({ userId, key }) => ({ userId, key })) } })] : []),
    ...(fresh.length ? [prisma.notification.createMany({ data: fresh, skipDuplicates: true })] : []),
  ]);
};

/** What was saved stays saved, even if nobody could be told about it. */
const quietly =
  (work) =>
  async (...args) => {
    try {
      await work(...args);
    } catch (error) {
      console.error("Notification failed:", error.message);
    }
  };

/** studentId → the student account that may see that record, if there is one. */
const accountsOf = async (ownerId, studentIds) => {
  const students = await prisma.student.findMany({ where: { ownerId, id: { in: studentIds }, email: { not: null } }, select: { id: true, email: true } });
  if (!students.length) return new Map();
  const users = await prisma.user.findMany({
    where: { email: { in: students.map(({ email }) => email) }, role: "student", emailVerified: true, approval: "APPROVED", suspendedAt: null },
    select: { id: true, email: true },
  });
  const byEmail = new Map(users.map(({ id, email }) => [email, id]));
  return new Map(students.flatMap(({ id, email }) => (byEmail.has(email) ? [[id, byEmail.get(email)]] : [])));
};

const subjectName = async (ownerId, id) => (await prisma.subject.findFirst({ where: { id, ownerId }, select: { name: true } }))?.name;

const dayMonth = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const statusTitle = { ABSENT: "Marked absent in", LATE: "Marked late in" };

/** After a register is saved. `marks` are { studentId, status }, with no status when a mark was removed. */
export const attendanceSaved = quietly(async (ownerId, { subjectId, date, marks }) => {
  const [subject, owner, accounts, counts] = await Promise.all([
    subjectName(ownerId, subjectId),
    prisma.user.findUnique({ where: { id: ownerId }, select: { minimumAttendance: true } }),
    accountsOf(ownerId, marks.map(({ studentId }) => studentId)),
    prisma.attendance.groupBy({
      by: ["studentId", "status"],
      where: { ownerId, subjectId, student: { enrollments: { some: { subjectId, status: "ENROLLED" } } } },
      _count: true,
    }),
  ]);
  if (!subject) return;
  const minimum = owner.minimumAttendance;

  const totals = new Map();
  for (const { studentId, status, _count } of counts) {
    const row = totals.get(studentId) ?? { total: 0, attended: 0 };
    row.total += _count;
    if (status !== "ABSENT") row.attended += _count;
    totals.set(studentId, row);
  }
  const isBelow = (studentId) => {
    const { total, attended } = totals.get(studentId) ?? { total: 0, attended: 0 };
    return total >= ENOUGH_CLASSES && attended * 100 < minimum * total;
  };

  const isRecent = Date.now() - date.getTime() < RECENT;
  const forStudents = marks.flatMap(({ studentId, status }) => {
    const userId = accounts.get(studentId);
    if (!userId) return [];
    const link = `/student/attendance?class=${subjectId}`;
    return [
      {
        userId,
        key: `mark:${subjectId}:${date.toISOString().slice(0, 10)}`,
        kind: "attendance",
        link,
        title: isRecent && statusTitle[status] ? `${statusTitle[status]} ${subject}` : null,
        body: dayMonth.format(date),
      },
      {
        userId,
        key: `below:${subjectId}`,
        kind: "warning",
        link,
        title: isBelow(studentId) ? `Your attendance in ${subject} is below ${minimum}%` : null,
        body: "Attend the next classes to bring it back up",
      },
    ];
  });

  const below = [...totals.keys()].filter(isBelow);
  const names = below.length ? await prisma.student.findMany({ where: { ownerId, id: { in: below } }, select: { name: true }, orderBy: { name: "asc" }, take: 3 }) : [];
  const rest = below.length - names.length;
  await put([
    ...forStudents,
    {
      userId: ownerId,
      key: `below:${subjectId}`,
      kind: "warning",
      link: "/analytics",
      title: below.length ? `${below.length} ${below.length === 1 ? "student is" : "students are"} below ${minimum}% in ${subject}` : null,
      body: names.map(({ name }) => name).join(", ") + (rest > 0 ? ` and ${rest} more` : ""),
    },
  ]);
});

const gradeText = (grade) => grade.replace("_PLUS", "+");

/** After marks are saved. `results` are { studentId, marks, totalMarks, grade }, with no grade when a result was removed. */
export const resultsSaved = quietly(async (ownerId, { subjectId, results }) => {
  const accounts = await accountsOf(ownerId, results.map(({ studentId }) => studentId));
  if (!accounts.size) return;
  const subject = await subjectName(ownerId, subjectId);
  await put(
    results.flatMap(({ studentId, marks, totalMarks, grade }) =>
      accounts.has(studentId)
        ? [
            {
              userId: accounts.get(studentId),
              key: `result:${subjectId}`,
              kind: "result",
              link: "/student/results",
              title: grade ? `Your ${subject} result is in` : null,
              body: grade ? `${marks} out of ${totalMarks}, grade ${gradeText(grade)}` : null,
            },
          ]
        : []
    )
  );
});

export const enrolled = quietly(async (ownerId, { subjectId, studentIds }) => {
  const accounts = await accountsOf(ownerId, studentIds);
  if (!accounts.size) return;
  const subject = await subjectName(ownerId, subjectId);
  await put(
    [...accounts.values()].flatMap((userId) => [
      { userId, key: `class:${subjectId}`, kind: "class", link: "/student", title: `You're now in ${subject}`, body: null },
      { userId, key: `declined:${subjectId}`, title: null },
    ])
  );
});

export const requestSent = quietly(async (ownerId, { subjectId, user }) => {
  await put([
    {
      userId: ownerId,
      key: `request:${subjectId}:${user.id}`,
      kind: "request",
      link: "/requests",
      title: `${user.name} asks to join ${await subjectName(ownerId, subjectId)}`,
      body: null,
    },
  ]);
});

/** Accepted, declined or withdrawn: the teacher has nothing left to do. */
export const requestClosed = quietly(async (ownerId, { subjectId, userId, declined }) => {
  await put([
    { userId: ownerId, key: `request:${subjectId}:${userId}`, title: null },
    ...(declined
      ? [{ userId, key: `declined:${subjectId}`, kind: "declined", link: "/student/classes", title: `Your request to join ${await subjectName(ownerId, subjectId)} was declined`, body: null }]
      : []),
  ]);
});

/** Tells every admin that someone has confirmed their address and is waiting. Only the first time. */
export const accountWaiting = quietly(async (user) => {
  const admins = await prisma.user.findMany({ where: { role: "admin", suspendedAt: null }, select: { id: true, email: true } });
  const { count } = await prisma.notification.createMany({
    data: admins.map(({ id }) => ({
      userId: id,
      key: `account:${user.id}`,
      kind: "account",
      link: "/admin/users?status=waiting",
      title: `${user.name} wants a ${user.role} account`,
      body: user.email,
    })),
    skipDuplicates: true,
  });
  if (!count) return;
  for (const { email } of admins) {
    inBackground(
      sendEmail({
        to: email,
        subject: `New ${user.role} account to approve`,
        title: `${user.name} wants a ${user.role} account`,
        body: `${user.email} has confirmed the address and is waiting. Approve or disapprove the account at ${env.APP_URL}/admin/users?status=waiting`,
      })
    );
  }
});

const decisionEmail = {
  APPROVED: {
    subject: "Your account is approved",
    title: "Your account is approved",
    body: `You can now sign in at ${env.APP_URL}/sign-in`,
  },
  DISAPPROVED: {
    subject: "Your account was not approved",
    title: "Your account was not approved",
    body: "An administrator looked at your account and did not approve it. If you think this is a mistake, contact your school.",
  },
};

/** An admin decided. The other admins no longer have to. */
export const accountDecided = quietly(async (user, approval) => {
  inBackground(sendEmail({ to: user.email, ...decisionEmail[approval] }));
  await prisma.notification.updateMany({ where: { key: `account:${user.id}`, readAt: null }, data: { readAt: new Date() } });
  await put([
    {
      userId: user.id,
      key: "approval",
      kind: "welcome",
      link: user.role === "student" ? "/student" : "/overview",
      title: approval === "APPROVED" ? "Your account is approved" : null,
      body: user.role === "student" ? "Your classes, attendance and results are in this portal" : "Your workspace is ready",
    },
  ]);
});

export const roleChanged = quietly((user) =>
  put([{ userId: user.id, key: "role", kind: "welcome", link: "/account", title: `Your account is now ${user.role === "admin" ? "an" : "a"} ${user.role} account`, body: "Changed by an admin" }])
);

export const accountRemoved = quietly((id) => prisma.notification.deleteMany({ where: { key: `account:${id}` } }));

export const deleteOldNotifications = (userId) =>
  prisma.notification.deleteMany({ where: { userId, createdAt: { lt: new Date(Date.now() - 90 * DAY) } } });

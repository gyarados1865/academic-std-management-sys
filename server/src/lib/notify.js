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

const inUse = { emailVerified: true, approval: "APPROVED", suspendedAt: null };

/** studentId → the student account that may see that record, if there is one. */
const accountsOf = async (studentIds) => {
  const students = await prisma.student.findMany({ where: { id: { in: studentIds }, email: { not: null } }, select: { id: true, email: true } });
  if (!students.length) return new Map();
  const users = await prisma.user.findMany({
    where: { ...inUse, role: "student", email: { in: students.map(({ email }) => email) } },
    select: { id: true, email: true },
  });
  const byEmail = new Map(users.map(({ id, email }) => [email, id]));
  return new Map(students.flatMap(({ id, email }) => (byEmail.has(email) ? [[id, byEmail.get(email)]] : [])));
};

/** The account of a teacher in a department's records, if they have one. */
const teacherAccount = async (email) =>
  email ? ((await prisma.user.findFirst({ where: { ...inUse, role: { in: ["teacher", "hod"] }, email }, select: { id: true } }))?.id ?? null) : null;

const subjectName = async (id) => (await prisma.subject.findUnique({ where: { id }, select: { name: true } }))?.name;

const dayMonth = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const statusTitle = { ABSENT: "Marked absent in", LATE: "Marked late in" };

/** After a register is saved. `marks` are { studentId, status }, with no status when a mark was removed. */
export const attendanceSaved = quietly(async ({ subjectId, date, marks }) => {
  const [subject, accounts, counts] = await Promise.all([
    prisma.subject.findUnique({
      where: { id: subjectId },
      select: { name: true, department: { select: { minimumAttendance: true } }, teacher: { select: { email: true } } },
    }),
    accountsOf(marks.map(({ studentId }) => studentId)),
    prisma.attendance.groupBy({
      by: ["studentId", "status"],
      where: { subjectId, student: { isActive: true, enrollments: { some: { subjectId, status: "ENROLLED" } } } },
      _count: true,
    }),
  ]);
  if (!subject) return;
  const { name, department, teacher } = subject;
  const minimum = department.minimumAttendance;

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
        title: isRecent && statusTitle[status] ? `${statusTitle[status]} ${name}` : null,
        body: dayMonth.format(date),
      },
      {
        userId,
        key: `below:${subjectId}`,
        kind: "warning",
        link,
        title: isBelow(studentId) ? `Your attendance in ${name} is below ${minimum}%` : null,
        body: "Attend the next classes to bring it back up",
      },
    ];
  });

  const below = [...totals.keys()].filter(isBelow);
  const [teacherId, names] = await Promise.all([
    teacherAccount(teacher?.email),
    below.length ? prisma.student.findMany({ where: { id: { in: below } }, select: { name: true }, orderBy: { name: "asc" }, take: 3 }) : [],
  ]);
  const rest = below.length - names.length;
  await put([
    ...forStudents,
    ...(teacherId
      ? [
          {
            userId: teacherId,
            key: `below:${subjectId}`,
            kind: "warning",
            link: `/analytics?subject=${subjectId}`,
            title: below.length ? `${below.length} ${below.length === 1 ? "student is" : "students are"} below ${minimum}% in ${name}` : null,
            body: names.map((student) => student.name).join(", ") + (rest > 0 ? ` and ${rest} more` : ""),
          },
        ]
      : []),
  ]);
});

const gradeText = (grade) => grade.replace("_PLUS", "+");

/** After marks are saved. `results` are { studentId, marks, totalMarks, grade }, with no grade when a result was removed. */
export const resultsSaved = quietly(async ({ subjectId, results }) => {
  const accounts = await accountsOf(results.map(({ studentId }) => studentId));
  if (!accounts.size) return;
  const subject = await subjectName(subjectId);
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

/** One subject was added to someone's semester, or given to them on its own. */
export const enrolled = quietly(async ({ subjectId, studentIds }) => {
  const accounts = await accountsOf(studentIds);
  if (!accounts.size) return;
  const subject = await subjectName(subjectId);
  await put([...accounts.values()].map((userId) => ({ userId, key: `class:${subjectId}`, kind: "class", link: "/student", title: `You're now in ${subject}`, body: null })));
});

/** They are in a semester now, with everything that is taught in it. */
export const semesterJoined = quietly(async (studentId) => {
  const userId = (await accountsOf([studentId])).get(studentId);
  if (!userId) return;
  const { semester } = await prisma.student.findUniqueOrThrow({
    where: { id: studentId },
    select: { semester: { select: { name: true, course: { select: { name: true } }, subjects: { select: { name: true }, orderBy: { code: "asc" } } } } },
  });
  await put([
    {
      userId,
      key: "semester",
      kind: "class",
      link: "/student",
      title: `You're enrolled in ${semester.name} of ${semester.course.name}`,
      body: semester.subjects.map(({ name }) => name).join(", ") || "Its subjects will appear once they are added",
    },
  ]);
});

/** Someone else teaches a subject from now on, or nobody does. */
export const teacherChanged = quietly(async ({ id, name, teacherId, semester }, previousId) => {
  const teachers = await prisma.teacher.findMany({ where: { id: { in: [teacherId, previousId].filter(Boolean) } }, select: { id: true, email: true } });
  const accountFor = (wanted) => teacherAccount(teachers.find((teacher) => teacher.id === wanted)?.email);
  const [now, before] = await Promise.all([accountFor(teacherId), accountFor(previousId)]);
  await put([
    ...(before && before !== now ? [{ userId: before, key: `teaching:${id}`, title: null }] : []),
    ...(now ? [{ userId: now, key: `teaching:${id}`, kind: "class", link: `/attendance?subject=${id}`, title: `You now teach ${name}`, body: `${semester.course.name}, ${semester.name}` }] : []),
  ]);
});

/** Someone wants to be let into a department. */
export const requestSent = quietly(async (user) => {
  const { department, semester } = await prisma.joinRequest.findUniqueOrThrow({
    where: { userId: user.id },
    select: { department: { select: { headId: true, name: true } }, semester: { select: { name: true, course: { select: { name: true } } } } },
  });
  const key = `request:${user.id}`;
  // What they asked before no longer matters to anyone.
  await prisma.notification.deleteMany({ where: { OR: [{ key }, { userId: user.id, key: "request" }] } });
  if (!department.headId) return;
  await put([
    {
      userId: department.headId,
      key,
      kind: "request",
      link: "/requests",
      title: semester ? `${user.name} asks to enroll in ${semester.name}` : `${user.name} asks to join as a teacher`,
      body: semester ? semester.course.name : department.name,
    },
  ]);
});

/** Declined or withdrawn: the head has nothing left to do. */
export const requestClosed = quietly(async (userId, { declined = false } = {}) => {
  await prisma.notification.deleteMany({ where: { key: `request:${userId}` } });
  if (!declined) return;
  const request = await prisma.joinRequest.findUnique({
    where: { userId },
    select: { department: { select: { name: true } }, semester: { select: { name: true, course: { select: { name: true } } } } },
  });
  if (!request) return;
  const { department, semester } = request;
  await put([
    {
      userId,
      key: "request",
      kind: "declined",
      link: semester ? "/student/enroll" : "/overview",
      title: semester ? `Your request for ${semester.name} was declined` : `Your request to join ${department.name} was declined`,
      body: semester ? semester.course.name : null,
    },
  ]);
});

export const requestAccepted = quietly(async ({ kind, recordId, userId }) => {
  await prisma.notification.deleteMany({ where: { OR: [{ key: `request:${userId}` }, { userId, key: "request" }] } });
  if (kind === "student") return semesterJoined(recordId);
  const { department } = await prisma.teacher.findUniqueOrThrow({ where: { id: recordId }, select: { department: { select: { name: true } } } });
  await put([{ userId, key: "department", kind: "welcome", link: "/overview", title: `You're now a teacher in ${department.name}`, body: "Your subjects appear once the head of department gives them to you" }]);
});

/** An admin gave a department to a teacher, or to someone else. */
export const headChanged = quietly(async ({ name, head }, previous) => {
  // Someone who was still asking to join a department isn't any more.
  if (head) await prisma.notification.deleteMany({ where: { OR: [{ key: `request:${head.id}` }, { userId: head.id, key: "request" }] } });
  await put([
    ...(previous ? [{ userId: previous.id, key: "department", kind: "welcome", link: "/overview", title: `You're no longer the head of ${name}`, body: "Your account is a teacher account again" }] : []),
    ...(head ? [{ userId: head.id, key: "department", kind: "welcome", link: "/overview", title: `You're now the head of ${name}`, body: "Its courses, semesters, subjects, teachers and students are in your portal" }] : []),
  ]);
});

/** "a teacher account", "an HOD account" */
const accountNames = { student: "a student", teacher: "a teacher", hod: "an HOD", admin: "an admin" };

/** Tells every admin that someone has confirmed their address and is waiting. Only the first time. */
export const accountWaiting = quietly(async (user) => {
  const admins = await prisma.user.findMany({ where: { role: "admin", suspendedAt: null }, select: { id: true, email: true } });
  const { count } = await prisma.notification.createMany({
    data: admins.map(({ id }) => ({
      userId: id,
      key: `account:${user.id}`,
      kind: "account",
      link: "/admin/users?status=waiting",
      title: `${user.name} wants ${accountNames[user.role]} account`,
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
        title: `${user.name} wants ${accountNames[user.role]} account`,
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

const nextSteps = {
  student: "Ask to be enrolled in your semester to see your classes",
  teacher: "Ask to join your department to see your subjects",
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
      body: nextSteps[user.role] ?? null,
    },
  ]);
});

export const roleChanged = quietly((user) =>
  put([{ userId: user.id, key: "role", kind: "welcome", link: "/account", title: `Your account is now ${accountNames[user.role]} account`, body: "Changed by an admin" }])
);

export const accountRemoved = quietly((id) => prisma.notification.deleteMany({ where: { key: `account:${id}` } }));

export const deleteOldNotifications = (userId) =>
  prisma.notification.deleteMany({ where: { userId, createdAt: { lt: new Date(Date.now() - 90 * DAY) } } });

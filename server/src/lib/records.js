import { id } from "./fields.js";
import prisma from "./prisma.js";
import { isSchool } from "./scope.js";

export const semesterFields = { select: { id: true, name: true, number: true, status: true, course: { select: { id: true, name: true, code: true } } } };
/** A subject with everything around it: its semester, its course and who teaches it. */
export const subjectFields = { select: { id: true, name: true, code: true, creditHours: true, semester: semesterFields, teacher: { select: { id: true, name: true } } } };

/** How many are in a subject now. */
export const taking = { select: { enrollments: { where: { status: "ENROLLED" } } } };

/** Enrollments, attendance and results all tie one student to one subject. */
export const recordInclude = {
  student: { select: { id: true, name: true, registrationNumber: true, photoId: true } },
  subject: subjectFields,
};

/** They can be narrowed to a person, a subject, or anything the subject is part of. */
export const recordFilters = { studentId: id("Student"), subjectId: id("Subject"), semesterId: id("Semester"), courseId: id("Course"), teacherId: id("Teacher") };
export const recordFilterWhere = {
  semesterId: (semesterId) => ({ subject: { semesterId } }),
  courseId: (courseId) => ({ subject: { semester: { courseId } } }),
  teacherId: (teacherId) => ({ subject: { teacherId } }),
};

/** For admins, the account that goes with a student or a teacher. Records and accounts are matched by address. */
export const withAccount = async ({ email }, scope) =>
  isSchool(scope) && { account: email ? await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, role: true, approval: true, emailVerified: true, suspendedAt: true } }) : null };

export const recordSearch = [
  "student.name",
  "student.registrationNumber",
  "subject.name",
  "subject.code",
];

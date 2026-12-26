import { publicUser } from "./people.js";

/** Enrollments, attendance and results all tie one student to one subject. */
export const recordInclude = {
  student: { include: { user: publicUser } },
  subject: { include: { semester: true } },
};

export const recordSearch = [
  "student.registrationNumber",
  "student.user.name",
  "subject.name",
  "subject.code",
];

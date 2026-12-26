/** Enrollments, attendance and results all tie one student to one subject. */
export const recordInclude = {
  student: { select: { id: true, name: true, registrationNumber: true, photoId: true } },
  subject: { select: { id: true, name: true, code: true, semester: { select: { name: true } } } },
};

export const recordSearch = [
  "student.name",
  "student.registrationNumber",
  "subject.name",
  "subject.code",
];

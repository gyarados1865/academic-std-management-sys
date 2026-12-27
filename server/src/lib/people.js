import prisma from "./prisma.js";

/** Which kind of record can be about an account. A head of department is still a teacher. */
export const recordOf = { student: "student", teacher: "teacher", hod: "teacher" };

/**
 * Records are found by the address of an account, so they follow it when it
 * changes. One whose department already has the new address stays as it was.
 */
export const moveRecords = async ({ role, email }, oldEmail) => {
  const model = recordOf[role];
  if (!model) return;
  const [from, to] = [oldEmail.toLowerCase(), email.toLowerCase()];
  await prisma[model].updateMany({ where: { email: from, department: { [`${model}s`]: { none: { email: to } } } }, data: { email: to } });
};

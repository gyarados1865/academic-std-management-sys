import prisma from "./prisma.js";

/** Which kind of record can be about an account. */
export const recordOf = { student: "student", teacher: "teacher" };

/**
 * Records are found by the address of an account, so they follow it when it
 * changes. One whose department already has the new address stays as it was.
 */
export const moveRecords = async ({ role, email }, oldEmail) => {
  const table = prisma[recordOf[role]];
  if (!table) return;
  const [from, to] = [oldEmail.toLowerCase(), email.toLowerCase()];
  await table.updateMany({ where: { email: from, department: { [`${role}s`]: { none: { email: to } } } }, data: { email: to } });
};

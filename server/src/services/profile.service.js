import { notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { readPhoto } from "./photo.service.js";

/**
 * Hands a student's own phone number, address and picture to the teachers who
 * have them in their records. It fills in what is empty and replaces what came
 * from the student before. Anything a teacher wrote stays as it is.
 */
export const passOn = async (tx, user, changes, where = {}) => {
  const records = { ...where, email: user.email.toLowerCase() };
  const untouched = (field) => ({ OR: [{ [field]: null }, { [field]: user[field] }] });

  for (const field of ["phone", "address"]) {
    if (changes[field] === undefined) continue;
    await tx.student.updateMany({ where: { ...records, ...untouched(field) }, data: { [field]: changes[field] } });
  }

  if (changes.photo === undefined) return;
  const students = await tx.student.findMany({ where: { ...records, ...untouched("photoId") }, select: { id: true, ownerId: true } });
  const studentId = { in: students.map(({ id }) => id) };
  await tx.studentPhoto.deleteMany({ where: { studentId } });
  if (changes.photo) {
    await tx.studentPhoto.createMany({ data: students.map(({ id, ownerId }) => ({ studentId: id, ownerId, data: changes.photo.data })) });
  }
  await tx.student.updateMany({ where: { id: studentId }, data: { photoId: changes.photo?.photoId ?? null } });
};

/** Everything a student account has to share, for a record that was just made or found. */
export const passOnAll = async (tx, user, studentId) => {
  const photo = user.photoId && (await tx.userPhoto.findUnique({ where: { userId: user.id } }));
  await passOn(tx, user, { phone: user.phone ?? undefined, address: user.address ?? undefined, photo: photo ? { data: photo.data, photoId: user.photoId } : undefined }, { id: studentId });
};

export const getUserPhoto = async (userId) => {
  const photo = await prisma.userPhoto.findUnique({ where: { userId }, select: { data: true, user: { select: { photoId: true } } } });
  if (!photo) throw notFound("Photo");
  return { data: Buffer.from(photo.data), photoId: photo.user.photoId };
};

export const saveUserPhoto = async (user, image) => {
  const photo = readPhoto(image);
  await prisma.$transaction(async (tx) => {
    await tx.userPhoto.upsert({ where: { userId: user.id }, create: { userId: user.id, data: photo.data }, update: { data: photo.data } });
    await tx.user.update({ where: { id: user.id }, data: { photoId: photo.photoId } });
    if (user.role === "student") await passOn(tx, user, { photo });
  });
  return { photoId: photo.photoId };
};

export const removeUserPhoto = (user) =>
  prisma.$transaction(async (tx) => {
    await tx.userPhoto.deleteMany({ where: { userId: user.id } });
    await tx.user.update({ where: { id: user.id }, data: { photoId: null } });
    // Only the copies of this picture. One a teacher added is theirs to remove.
    if (user.role === "student" && user.photoId) await passOn(tx, user, { photo: null });
  });

/** What is written on someone's card, next to their name and picture. */
export const saveCard = (user, card) =>
  prisma.$transaction(async (tx) => {
    const { phone, address, idNumber } = await tx.user.update({ where: { id: user.id }, data: card });
    if (user.role === "student") await passOn(tx, user, card);
    return { phone, address, idNumber };
  });

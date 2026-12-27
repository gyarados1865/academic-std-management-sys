import { notFound } from "../lib/errors.js";
import { recordOf } from "../lib/people.js";
import prisma from "../lib/prisma.js";
import { readPhoto } from "./photo.service.js";

/**
 * Hands someone's own phone number, address and picture to the departments that
 * have a record of them. It fills in what is empty and replaces what came from
 * the same person before. Anything the head of department wrote stays as it is.
 */
const passOn = async (tx, user, changes, where = {}) => {
  const model = recordOf[user.role];
  if (!model) return;
  const [people, photos, key] = [tx[model], tx[`${model}Photo`], `${model}Id`];
  const records = { ...where, email: user.email.toLowerCase() };
  const untouched = (field) => ({ OR: [{ [field]: null }, { [field]: user[field] }] });

  for (const field of ["phone", "address"]) {
    if (changes[field] === undefined) continue;
    await people.updateMany({ where: { ...records, ...untouched(field) }, data: { [field]: changes[field] } });
  }

  if (changes.photo === undefined) return;
  const found = await people.findMany({ where: { ...records, ...untouched("photoId") }, select: { id: true, departmentId: true } });
  const ids = { in: found.map(({ id }) => id) };
  await photos.deleteMany({ where: { [key]: ids } });
  if (changes.photo) {
    await photos.createMany({ data: found.map(({ id, departmentId }) => ({ [key]: id, departmentId, data: changes.photo.data })) });
  }
  await people.updateMany({ where: { id: ids }, data: { photoId: changes.photo?.photoId ?? null } });
};

/** Everything an account has to share, for a record that was just made or found. */
export const passOnAll = async (tx, user, recordId) => {
  const photo = user.photoId && (await tx.userPhoto.findUnique({ where: { userId: user.id } }));
  await passOn(tx, user, { phone: user.phone ?? undefined, address: user.address ?? undefined, photo: photo ? { data: photo.data, photoId: user.photoId } : undefined }, { id: recordId });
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
    await passOn(tx, user, { photo });
  });
  return { photoId: photo.photoId };
};

export const removeUserPhoto = (user) =>
  prisma.$transaction(async (tx) => {
    await tx.userPhoto.deleteMany({ where: { userId: user.id } });
    await tx.user.update({ where: { id: user.id }, data: { photoId: null } });
    // Only the copies of this picture. One a head of department added is theirs to remove.
    if (user.photoId) await passOn(tx, user, { photo: null });
  });

/** What is written on someone's card, next to their name and picture. */
export const saveCard = (user, card) =>
  prisma.$transaction(async (tx) => {
    const { phone, address, idNumber } = await tx.user.update({ where: { id: user.id }, data: card });
    await passOn(tx, user, card);
    return { phone, address, idNumber };
  });

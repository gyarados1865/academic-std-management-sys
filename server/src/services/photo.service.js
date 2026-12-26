import { randomUUID } from "node:crypto";

import { invalid, notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";

/** The website and the app shrink photos to a small square first, so this is generous. */
export const MAX_PHOTO_BYTES = 140 * 1024;

const isJpeg = (data) =>
  data.length > 100 && data.readUIntBE(0, 3) === 0xffd8ff && data.readUInt16BE(data.length - 2) === 0xffd9;

const requireStudent = async (ownerId, id) => {
  const student = await prisma.student.findFirst({ where: { id, ownerId }, select: { id: true } });
  if (!student) throw notFound("Student");
};

export const getPhoto = async (ownerId, studentId) => {
  const photo = await prisma.studentPhoto.findFirst({
    where: { studentId, ownerId },
    select: { data: true, student: { select: { photoId: true } } },
  });
  if (!photo) throw notFound("Photo");
  return { data: Buffer.from(photo.data), photoId: photo.student.photoId };
};

/** Every upload gets a new photoId, which is part of the photo's address. Caches can then keep it for good. */
export const savePhoto = async (ownerId, studentId, image) => {
  await requireStudent(ownerId, studentId);

  const data = Buffer.from(image, "base64");
  if (data.length > MAX_PHOTO_BYTES) throw invalid([{ field: "image", message: "The photo is too large" }]);
  if (!isJpeg(data)) throw invalid([{ field: "image", message: "The photo must be a JPEG" }]);

  const photoId = randomUUID();
  await prisma.$transaction([
    prisma.studentPhoto.upsert({
      where: { studentId, ownerId },
      create: { studentId, ownerId, data },
      update: { data },
    }),
    prisma.student.update({ where: { id: studentId, ownerId }, data: { photoId } }),
  ]);
  return { photoId };
};

export const removePhoto = async (ownerId, studentId) => {
  await requireStudent(ownerId, studentId);
  await prisma.$transaction([
    prisma.studentPhoto.deleteMany({ where: { studentId, ownerId } }),
    prisma.student.update({ where: { id: studentId, ownerId }, data: { photoId: null } }),
  ]);
};

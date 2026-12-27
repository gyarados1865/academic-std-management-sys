import { randomUUID } from "node:crypto";

import { invalid, notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";

/** The website and the app shrink photos to a small square first, so this is generous. */
export const MAX_PHOTO_BYTES = 140 * 1024;

const isJpeg = (data) =>
  data.length > 100 && data.readUIntBE(0, 3) === 0xffd8ff && data.readUInt16BE(data.length - 2) === 0xffd9;

/** The picture in a request. Every upload gets a new photoId, which is part of its address, so caches can keep it for good. */
export const readPhoto = (image) => {
  const data = Buffer.from(image, "base64");
  if (data.length > MAX_PHOTO_BYTES) throw invalid([{ field: "image", message: "The photo is too large" }]);
  if (!isJpeg(data)) throw invalid([{ field: "image", message: "The photo must be a JPEG" }]);
  return { data, photoId: randomUUID() };
};

/** Photos of the people in a workspace. `model` is "student" or "teacher". */
const photosOf = (model, label) => {
  const photos = prisma[`${model}Photo`];
  const people = prisma[model];
  const key = `${model}Id`;

  const requirePerson = async (ownerId, id) => {
    if (!(await people.findFirst({ where: { id, ownerId }, select: { id: true } }))) throw notFound(label);
  };

  return {
    async get(ownerId, id) {
      const photo = await photos.findFirst({
        where: { [key]: id, ownerId },
        select: { data: true, [model]: { select: { photoId: true } } },
      });
      if (!photo) throw notFound("Photo");
      return { data: Buffer.from(photo.data), photoId: photo[model].photoId };
    },

    async save(ownerId, id, image) {
      await requirePerson(ownerId, id);
      const { data, photoId } = readPhoto(image);
      await prisma.$transaction([
        photos.upsert({ where: { [key]: id, ownerId }, create: { [key]: id, ownerId, data }, update: { data } }),
        people.update({ where: { id, ownerId }, data: { photoId } }),
      ]);
      return { photoId };
    },

    async remove(ownerId, id) {
      await requirePerson(ownerId, id);
      await prisma.$transaction([
        photos.deleteMany({ where: { [key]: id, ownerId } }),
        people.update({ where: { id, ownerId }, data: { photoId: null } }),
      ]);
    },
  };
};

export const studentPhotos = photosOf("student", "Student");
export const teacherPhotos = photosOf("teacher", "Teacher");

import { notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { teacherPhotos } from "./photo.service.js";

const recordsOf = (user, where = {}) => ({ ...where, email: user.email.toLowerCase() });

/** The departments a teacher works in, and what their records there say. */
export const getTeacherRecords = async (user) => {
  const teachers = await prisma.teacher.findMany({
    where: recordsOf(user),
    select: {
      id: true,
      name: true,
      employeeId: true,
      designation: true,
      phone: true,
      address: true,
      photoId: true,
      isActive: true,
      department: { select: { id: true, name: true, code: true, head: { select: { name: true } } } },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
  });
  return teachers.map(({ department: { head, ...department }, ...record }) => ({ ...record, department: { ...department, head: head?.name ?? null } }));
};

export const getOwnTeacherPhoto = async (user, teacherId) => {
  const teacher = await prisma.teacher.findFirst({ where: recordsOf(user, { id: teacherId }), select: { departmentId: true } });
  if (!teacher) throw notFound("Photo");
  return teacherPhotos.get(teacher, teacherId);
};

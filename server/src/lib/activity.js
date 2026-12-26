import prisma from "./prisma.js";

/**
 * Notes that something happened. Admins can read these, so pass only what kind
 * of record it was, never a name or anything else from the record itself.
 */
export const logActivity = (userId, action, resource = null, count = 1) =>
  prisma.activity.create({ data: { userId, action, resource, count } });

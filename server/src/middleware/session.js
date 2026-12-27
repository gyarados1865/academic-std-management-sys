import { fromNodeHeaders } from "better-auth/node";

import { env } from "../config/env.js";
import { auth } from "../lib/auth.js";
import { AppError, forbidden, notApproved, unauthorized } from "../lib/errors.js";
import prisma from "../lib/prisma.js";
import { headScope, schoolScope, teacherScope } from "../lib/scope.js";
import { throttle } from "../lib/throttle.js";

/** Reads the session from the database every time, so a suspension takes effect at once. */
export const requireUser = async (req, res, next) => {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });

  if (!session) throw unauthorized();
  if (session.user.suspendedAt) throw forbidden("This account is suspended.");
  if (session.user.approval !== "APPROVED") throw notApproved(session.user.approval);

  req.user = session.user;
  next();
};

export const requireAdmin = (req, res, next) => {
  if (req.user.role !== "admin") throw forbidden();
  next();
};

const roleNames = { student: "student", teacher: "teacher", hod: "head of department", admin: "admin" };
const listed = new Intl.ListFormat("en-GB", { type: "conjunction" });

const isRead = (req) => req.method === "GET" || req.method === "HEAD";

/** Records are matched by address, so the address has to be confirmed. */
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role) || !req.user.emailVerified) {
      throw forbidden(`This is for ${listed.format(roles.map((role) => roleNames[role]))} accounts.`);
    }
    next();
  };

/** The subjects the caller teaches. For marking, where being the head of department makes no difference. */
export const loadTeaching = async (req, res, next) => {
  const teachers = await prisma.teacher.findMany({ where: { email: req.user.email.toLowerCase(), isActive: true }, select: { id: true } });
  req.scope = teacherScope(teachers.map((teacher) => teacher.id));
  next();
};

/** Works out what the caller may reach. Admins look at everything, and change none of it. */
export const loadScope = async (req, res, next) => {
  const { id, role } = req.user;
  if (role === "teacher") return loadTeaching(req, res, next);
  if (role === "admin" && isRead(req)) {
    req.scope = schoolScope;
    return next();
  }
  if (role !== "hod") throw forbidden();
  const department = await prisma.department.findUnique({ where: { headId: id }, select: { id: true } });
  if (!department) throw new AppError(409, "NO_DEPARTMENT", "You don't have a department. Ask an admin to give you one.");
  req.scope = headScope(department.id);
  next();
};

/**
 * Browsers name the site a change comes from. Refuse other sites, so a page
 * elsewhere cannot use someone's signed-in cookie. The mobile app sends no Origin.
 */
export const sameOrigin = (req, res, next) => {
  const { origin } = req.headers;

  if (!isRead(req) && origin && origin !== env.APP_URL) {
    throw new AppError(403, "BAD_ORIGIN", "This request came from another site.");
  }
  next();
};

export const limitWrites = async (req, res, next) => {
  if (!isRead(req)) await throttle(`write:${req.user.id}`, { max: 120, seconds: 60 });
  next();
};

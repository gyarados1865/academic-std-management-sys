import { fromNodeHeaders } from "better-auth/node";

import { env } from "../config/env.js";
import { auth } from "../lib/auth.js";
import { AppError, forbidden, notApproved, unauthorized } from "../lib/errors.js";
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

/** Only teachers keep a workspace. Admins look after accounts, and students read their own records. */
export const requireTeacher = (req, res, next) => {
  if (req.user.role !== "teacher") throw forbidden("This is for teacher accounts.");
  next();
};

/** Records are matched by address, so the address has to be confirmed. */
export const requireStudent = (req, res, next) => {
  if (req.user.role !== "student" || !req.user.emailVerified) throw forbidden("This is for student accounts.");
  next();
};

const isRead = (req) => req.method === "GET" || req.method === "HEAD";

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

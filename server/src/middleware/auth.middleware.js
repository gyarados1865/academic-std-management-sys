import jwt from "jsonwebtoken";

import { env } from "../config/env.js";
import { forbidden, unauthorized } from "../lib/errors.js";

export const authenticate = (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? "").split(" ");

  if (scheme !== "Bearer" || !token) throw unauthorized();

  try {
    req.user = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw unauthorized("Your session has expired. Sign in again.");
  }

  next();
};

export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };

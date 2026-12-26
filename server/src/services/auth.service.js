import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { env } from "../config/env.js";
import { unauthorized } from "../lib/errors.js";
import { publicUser } from "../lib/people.js";
import prisma from "../lib/prisma.js";

// Compared against when the email is unknown, so both failures take the same time.
const decoyHash = bcrypt.hashSync("not-a-real-password", 10);

export const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({ where: { email } });
  const matches = await bcrypt.compare(password, user?.password ?? decoyHash);

  if (!user || !matches) throw unauthorized("Invalid email or password.");

  const token = jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
};

/** Anyone can call this, so the role is fixed. Only an admin can grant another one. */
export const registerUser = async ({ name, email, password }) =>
  prisma.user.create({
    data: { name, email, password: await bcrypt.hash(password, 10), role: "STUDENT" },
    ...publicUser,
  });

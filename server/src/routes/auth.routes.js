import { Router } from "express";
import Joi from "joi";

import { notFound } from "../lib/errors.js";
import { email, text } from "../lib/fields.js";
import { publicUser } from "../lib/people.js";
import prisma from "../lib/prisma.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.js";
import { loginUser, registerUser } from "../services/auth.service.js";

export const loginSchema = Joi.object({
  email: email().required(),
  password: Joi.string().max(200).required().label("Password"),
});

export const registerSchema = Joi.object({
  name: text("Name", { min: 2 }).required(),
  email: email().required(),
  password: text("Password", { min: 8, max: 72 }).required(),
});

const router = Router();

router.post("/register", validateBody(registerSchema), async (req, res) => {
  const data = await registerUser(req.body);
  res.status(201).json({ success: true, message: "Account created.", data });
});

router.post("/login", validateBody(loginSchema), async (req, res) => {
  res.json({ success: true, message: "Signed in.", data: await loginUser(req.body) });
});

router.get("/me", authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, ...publicUser });
  if (!user) throw notFound("Account");
  res.json({ success: true, user });
});

export default router;

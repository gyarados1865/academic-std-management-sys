import { Router } from "express";
import Joi from "joi";

import { logActivity } from "../lib/activity.js";
import { AppError } from "../lib/errors.js";
import { choice } from "../lib/fields.js";
import prisma from "../lib/prisma.js";
import { validateBody } from "../middleware/validate.js";

export const schemas = { portal: Joi.object({ portal: choice("Portal", ["student", "teacher"]).required() }) };

const router = Router();

/** For someone who signed up on the wrong side. Whatever a teacher kept stays, and is there again if they switch back. */
router.put("/", validateBody(schemas.portal), async (req, res) => {
  const { id, role } = req.user;
  if (role === "admin") throw new AppError(400, "ADMIN_ACCOUNT", "Admins already have the teacher portal.");

  await prisma.user.update({ where: { id }, data: { role: req.body.portal } });
  await logActivity(id, "portal.changed");
  res.json({ success: true, message: "Portal changed.", data: { role: req.body.portal } });
});

export default router;

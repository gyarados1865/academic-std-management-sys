import { Router } from "express";
import Joi from "joi";

import { id } from "../lib/fields.js";
import prisma from "../lib/prisma.js";
import { validateBody } from "../middleware/validate.js";

const LATEST = 50;

export const schemas = {
  read: Joi.object({ ids: Joi.array().items(id("Notification")).max(LATEST).unique().label("Notifications") }),
};

const router = Router();

router.get("/", async (req, res) => {
  const where = { userId: req.user.id };
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where,
      omit: { userId: true, key: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: LATEST,
    }),
    prisma.notification.count({ where: { ...where, readAt: null } }),
  ]);
  res.json({ success: true, data: { items, unread } });
});

/** All of them, unless some are named. */
router.put("/read", validateBody(schemas.read), async (req, res) => {
  const { ids } = req.body;
  const { count } = await prisma.notification.updateMany({
    where: { userId: req.user.id, readAt: null, ...(ids && { id: { in: ids } }) },
    data: { readAt: new Date() },
  });
  res.json({ success: true, message: "Marked as read.", data: { count } });
});

router.delete("/", async (req, res) => {
  const { count } = await prisma.notification.deleteMany({ where: { userId: req.user.id } });
  res.json({ success: true, message: "Notifications cleared.", data: { count } });
});

export default router;

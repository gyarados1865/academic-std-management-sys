import { Router } from "express";
import Joi from "joi";

import { logActivity } from "../lib/activity.js";
import { id } from "../lib/fields.js";
import { sendPhoto } from "../lib/photo.js";
import { throttle } from "../lib/throttle.js";
import { requireRole } from "../middleware/session.js";
import { validateBody } from "../middleware/validate.js";
import { askToTeach, getOwnRequest, listDepartments, withdrawRequest } from "../services/joining.service.js";
import { getOwnTeacherPhoto, getTeacherRecords } from "../services/teacher.service.js";

export const schemas = {
  request: Joi.object({ departmentId: id("Department").required() }),
};

const router = Router();

/** Where they work, and the request that is still waiting. Heads of department teach too. */
router.get("/", requireRole("hod", "teacher"), async (req, res) => {
  const [records, request] = await Promise.all([getTeacherRecords(req.user), getOwnRequest(req.user)]);
  res.json({ success: true, data: { records, request } });
});

router.get("/photo/:id", requireRole("hod", "teacher"), async (req, res) => {
  sendPhoto(req, res, await getOwnTeacherPhoto(req.user, req.params.id));
});

// Asking to join a department is for teachers. A head already has one.
router.use(requireRole("teacher"));

router.get("/departments", async (req, res) => {
  res.json({ success: true, data: await listDepartments() });
});

router.post("/request", validateBody(schemas.request), async (req, res) => {
  await throttle(`join:${req.user.id}`, { max: 20, seconds: 24 * 60 * 60 });
  const data = await askToTeach(req.user, req.body);
  await logActivity(req.user.id, "request.sent");
  res.status(201).json({ success: true, message: "Request sent.", data });
});

router.delete("/request", async (req, res) => {
  await withdrawRequest(req.user);
  res.json({ success: true, message: "Request withdrawn." });
});

export default router;

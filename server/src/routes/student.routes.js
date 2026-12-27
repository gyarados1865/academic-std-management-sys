import { Router } from "express";
import Joi from "joi";

import { logActivity } from "../lib/activity.js";
import { choice, id } from "../lib/fields.js";
import { sendPhoto } from "../lib/photo.js";
import { throttle } from "../lib/throttle.js";
import { requireRole } from "../middleware/session.js";
import { validateBody } from "../middleware/validate.js";
import { askToEnroll, getOwnRequest, listProgrammes, withdrawRequest } from "../services/joining.service.js";
import { getOwnStudentPhoto, getStudentHome } from "../services/student.service.js";

export const schemas = {
  request: Joi.object({
    semesterId: id("Semester").required(),
    gender: choice("Gender", ["MALE", "FEMALE", "OTHER"]).empty(""),
  }),
};

const router = Router();

router.use(requireRole("student"));

router.get("/", async (req, res) => {
  res.json({ success: true, data: await getStudentHome(req.user) });
});

router.get("/photo/:id", async (req, res) => {
  sendPhoto(req, res, await getOwnStudentPhoto(req.user, req.params.id));
});

router.get("/programmes", async (req, res) => {
  res.json({ success: true, data: await listProgrammes(req.user) });
});

router.get("/request", async (req, res) => {
  res.json({ success: true, data: await getOwnRequest(req.user) });
});

router.post("/request", validateBody(schemas.request), async (req, res) => {
  // Enough to change your mind a few times, too few to bother anyone.
  await throttle(`join:${req.user.id}`, { max: 20, seconds: 24 * 60 * 60 });
  const data = await askToEnroll(req.user, req.body);
  await logActivity(req.user.id, "request.sent");
  res.status(201).json({ success: true, message: "Request sent.", data });
});

router.delete("/request", async (req, res) => {
  await withdrawRequest(req.user);
  res.json({ success: true, message: "Request withdrawn." });
});

export default router;

import { Router } from "express";
import Joi from "joi";

import { logActivity } from "../lib/activity.js";
import { choice, id, text } from "../lib/fields.js";
import { throttle } from "../lib/throttle.js";
import { requireStudent } from "../middleware/session.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { askToJoin, findClasses, getOwnPhoto, getStudentHome, listOwnRequests, withdrawRequest } from "../services/student.service.js";

export const schemas = {
  classes: Joi.object({ search: Joi.string().trim().max(100).allow("") }),
  request: Joi.object({
    subjectId: id("Class").required(),
    registrationNumber: text("Registration number", { max: 40 }).empty(""),
    gender: choice("Gender", ["MALE", "FEMALE", "OTHER"]).empty(""),
  }),
};

const router = Router();

router.use(requireStudent);

router.get("/", async (req, res) => {
  res.json({ success: true, data: await getStudentHome(req.user) });
});

router.get("/photo/:id", async (req, res) => {
  const { data, photoId } = await getOwnPhoto(req.user, req.params.id);
  if (req.query.v === photoId) res.set("Cache-Control", "private, max-age=604800, immutable");
  res.type("image/jpeg").send(data);
});

router.get("/classes", validateQuery(schemas.classes), async (req, res) => {
  res.json({ success: true, data: await findClasses(req.user, req.filters) });
});

router.get("/requests", async (req, res) => {
  res.json({ success: true, data: await listOwnRequests(req.user) });
});

router.post("/requests", validateBody(schemas.request), async (req, res) => {
  // Enough for a full timetable, too few to bother every teacher on the site.
  await throttle(`join:${req.user.id}`, { max: 20, seconds: 24 * 60 * 60 });
  const data = await askToJoin(req.user, req.body);
  await logActivity(req.user.id, "request.sent");
  res.status(201).json({ success: true, message: "Request sent.", data });
});

router.delete("/requests/:id", async (req, res) => {
  await withdrawRequest(req.user, req.params.id);
  res.json({ success: true, message: "Request withdrawn." });
});

export default router;

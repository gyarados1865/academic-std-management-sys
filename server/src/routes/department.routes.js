import { Router } from "express";
import Joi from "joi";

import { logActivity } from "../lib/activity.js";
import { id, optionalText, text, whole } from "../lib/fields.js";
import { throttle } from "../lib/throttle.js";
import { loadScope, requireRole } from "../middleware/session.js";
import { validateBody } from "../middleware/validate.js";
import {
  addSampleData,
  clearDepartment,
  createDepartment,
  exportDepartment,
  getOwnDepartment,
  updateDepartment,
} from "../services/department.service.js";
import { enrollStudents } from "../services/enrollment.service.js";
import { acceptRequest, declineRequest, listRequests } from "../services/joining.service.js";

const MAX_CLASS = 500;

const department = Joi.object({
  name: text("Department name", { min: 2 }),
  code: text("Department code", { min: 2, max: 20 }),
  description: optionalText("Description", 1000),
  minimumAttendance: whole("Minimum attendance", 1, 100),
});

export const schemas = {
  create: department.fork(["name", "code"], (field) => field.required()),
  update: department.min(1).messages({ "object.min": "Send at least one field to update" }),
  accept: Joi.object({
    number: text("Number", { max: 40 }).empty("").description("Roll number or employee ID, for someone who has no record yet"),
  }),
  enroll: Joi.object({
    subjectId: id("Subject").required(),
    studentIds: Joi.array().items(id("Student")).min(1).max(MAX_CLASS).unique().required().label("Students"),
  }),
  clear: Joi.object({
    confirm: Joi.valid("DELETE").required().messages({ "any.*": "Type DELETE to confirm" }),
  }),
};

const router = Router();

/** The head of department's own department. */
router.use(requireRole("hod"));

router.get("/", async (req, res) => {
  res.json({ success: true, data: await getOwnDepartment(req.user) });
});

router.post("/", validateBody(schemas.create), async (req, res) => {
  const data = await createDepartment(req.user, req.body);
  await logActivity(req.user.id, "record.created", "department");
  res.status(201).json({ success: true, message: "Department created.", data });
});

// Everything else needs a department to work on.
router.use(loadScope);

router.patch("/", validateBody(schemas.update), async (req, res) => {
  const data = await updateDepartment(req.scope, req.body);
  await logActivity(req.user.id, "record.updated", "department");
  res.json({ success: true, message: "Department updated.", data });
});

router.get("/requests", async (req, res) => {
  res.json({ success: true, data: await listRequests(req.scope) });
});

router.post("/requests/:id/accept", validateBody(schemas.accept), async (req, res) => {
  const data = await acceptRequest(req.scope, req.params.id, req.body);
  await logActivity(req.user.id, "request.accepted");
  res.json({ success: true, message: "Request accepted.", data });
});

router.post("/requests/:id/decline", async (req, res) => {
  await declineRequest(req.scope, req.params.id);
  await logActivity(req.user.id, "request.declined");
  res.json({ success: true, message: "Request declined." });
});

router.post("/enroll", validateBody(schemas.enroll), async (req, res) => {
  const count = await enrollStudents(req.scope, req.body);
  if (count) await logActivity(req.user.id, "record.created", "enrollment", count);
  res.status(201).json({ success: true, message: `${count} enrolled.`, data: { count } });
});

router.get("/export", async (req, res) => {
  await throttle(`export:${req.user.id}`, { max: 10, seconds: 60 * 60 });
  const data = await exportDepartment(req.user, req.scope);
  await logActivity(req.user.id, "data.exported");
  res.attachment(`sms-export-${data.exportedAt.slice(0, 10)}.json`).json(data);
});

router.post("/sample-data", async (req, res) => {
  await addSampleData(req.scope);
  await logActivity(req.user.id, "sample.added");
  res.status(201).json({ success: true, message: "Sample data added." });
});

router.post("/clear", validateBody(schemas.clear), async (req, res) => {
  const count = await clearDepartment(req.scope);
  await logActivity(req.user.id, "data.cleared", null, count);
  res.json({ success: true, message: "Department cleared.", data: { count } });
});

export default router;

import { Router } from "express";
import Joi from "joi";

import { logActivity } from "../lib/activity.js";
import { choice, day, id, whole } from "../lib/fields.js";
import { throttle } from "../lib/throttle.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { getAnalytics } from "../services/analytics.service.js";
import { getPhoto, removePhoto, savePhoto } from "../services/photo.service.js";
import { acceptRequest, declineRequest, listRequests, setOpen } from "../services/requests.service.js";
import {
  enrollStudents,
  getMarksheet,
  getRegister,
  saveMarksheet,
  saveRegister,
} from "../services/register.service.js";
import {
  addSampleData,
  clearWorkspace,
  exportWorkspace,
  getOptions,
} from "../services/workspace.service.js";

const MAX_CLASS = 500;

const optionalId = (label) => id(label).empty("").optional();

const forEachStudent = (fields) =>
  Joi.array()
    .items(Joi.object({ studentId: id("Student").required(), ...fields }))
    .min(1)
    .max(MAX_CLASS)
    .unique("studentId")
    .required()
    .label("Marks")
    .messages({ "array.unique": "A student appears more than once" });

export const schemas = {
  analytics: Joi.object({
    from: day("From").required(),
    to: day("To").required(),
    today: day("Today"),
    departmentId: optionalId("Department"),
    subjectId: optionalId("Subject"),
  }).custom((value, helpers) =>
    value.from > value.to || value.to - value.from > 5 * 366 * 24 * 60 * 60 * 1000
      ? helpers.message("Choose a start date before the end date, at most five years apart")
      : value
  ),
  registerQuery: Joi.object({ subjectId: id("Subject").required(), date: day("Date").required() }),
  register: Joi.object({
    subjectId: id("Subject").required(),
    date: day("Date").required(),
    marks: forEachStudent({
      status: choice("Status", ["PRESENT", "ABSENT", "LATE"]).required(),
    }),
  }),
  marksheetQuery: Joi.object({ subjectId: id("Subject").required() }),
  marksheet: Joi.object({
    subjectId: id("Subject").required(),
    totalMarks: whole("Total marks", 1, 10000).required(),
    marks: forEachStudent({
      marks: Joi.number().min(0).max(10000).precision(2).required().label("Marks"),
    }),
  }),
  enroll: Joi.object({
    subjectId: id("Subject").required(),
    studentIds: Joi.array().items(id("Student")).min(1).max(MAX_CLASS).unique().required().label("Students"),
  }),
  open: Joi.object({
    subjectIds: Joi.array().items(id("Class")).min(1).max(MAX_CLASS).unique().required().label("Classes"),
    open: Joi.boolean().required().label("Open"),
  }),
  photo: Joi.object({
    image: Joi.string()
      .base64()
      .required()
      .label("Photo")
      .messages({ "any.required": "Choose a photo", "string.empty": "Choose a photo", "string.base64": "The photo could not be read" }),
  }),
  clear: Joi.object({
    confirm: Joi.valid("DELETE").required().messages({ "any.*": "Type DELETE to confirm" }),
  }),
};

const router = Router();

router.get("/options", async (req, res) => {
  res.json({ success: true, data: await getOptions(req.user.id) });
});

router.get("/analytics", validateQuery(schemas.analytics), async (req, res) => {
  res.json({ success: true, data: await getAnalytics(req.user, req.filters) });
});

router.get("/register", validateQuery(schemas.registerQuery), async (req, res) => {
  res.json({ success: true, data: await getRegister(req.user.id, req.filters) });
});

router.put("/register", validateBody(schemas.register), async (req, res) => {
  await saveRegister(req.user.id, req.body);
  await logActivity(req.user.id, "register.marked", "attendance", req.body.marks.length);
  res.json({ success: true, message: "Register saved." });
});

router.get("/marksheet", validateQuery(schemas.marksheetQuery), async (req, res) => {
  res.json({ success: true, data: await getMarksheet(req.user.id, req.filters) });
});

router.put("/marksheet", validateBody(schemas.marksheet), async (req, res) => {
  await saveMarksheet(req.user.id, req.body);
  await logActivity(req.user.id, "marks.entered", "result", req.body.marks.length);
  res.json({ success: true, message: "Marks saved." });
});

router.post("/enrollments/bulk", validateBody(schemas.enroll), async (req, res) => {
  const count = await enrollStudents(req.user.id, req.body);
  if (count) await logActivity(req.user.id, "record.created", "enrollment", count);
  res.status(201).json({ success: true, message: `${count} enrolled.`, data: { count } });
});

router.get("/requests", async (req, res) => {
  res.json({ success: true, data: await listRequests(req.user.id) });
});

router.put("/requests/open", validateBody(schemas.open), async (req, res) => {
  const count = await setOpen(req.user.id, req.body);
  await logActivity(req.user.id, "record.updated", "subject", count);
  res.json({ success: true, message: "Saved.", data: { count } });
});

router.post("/requests/:id/accept", async (req, res) => {
  const data = await acceptRequest(req.user.id, req.params.id);
  await logActivity(req.user.id, "request.accepted");
  res.json({ success: true, message: "Added to the class.", data });
});

router.post("/requests/:id/decline", async (req, res) => {
  await declineRequest(req.user.id, req.params.id);
  await logActivity(req.user.id, "request.declined");
  res.json({ success: true, message: "Request declined." });
});

router.get("/students/:id/photo", async (req, res) => {
  const { data, photoId } = await getPhoto(req.user.id, req.params.id);
  // The address with the current photoId only ever shows this photo.
  if (req.query.v === photoId) res.set("Cache-Control", "private, max-age=604800, immutable");
  res.type("image/jpeg").send(data);
});

router.put("/students/:id/photo", validateBody(schemas.photo), async (req, res) => {
  const data = await savePhoto(req.user.id, req.params.id, req.body.image);
  await logActivity(req.user.id, "record.updated", "student");
  res.json({ success: true, message: "Photo saved.", data });
});

router.delete("/students/:id/photo", async (req, res) => {
  await removePhoto(req.user.id, req.params.id);
  await logActivity(req.user.id, "record.updated", "student");
  res.json({ success: true, message: "Photo removed." });
});

router.get("/account/export", async (req, res) => {
  await throttle(`export:${req.user.id}`, { max: 10, seconds: 60 * 60 });
  const data = await exportWorkspace(req.user);
  await logActivity(req.user.id, "data.exported");
  res.attachment(`sms-export-${data.exportedAt.slice(0, 10)}.json`).json(data);
});

router.post("/account/sample-data", async (req, res) => {
  await addSampleData(req.user.id);
  await logActivity(req.user.id, "sample.added");
  res.status(201).json({ success: true, message: "Sample data added." });
});

router.post("/account/clear", validateBody(schemas.clear), async (req, res) => {
  const count = await clearWorkspace(req.user.id);
  await logActivity(req.user.id, "data.cleared", null, count);
  res.json({ success: true, message: "Workspace cleared.", data: { count } });
});

export default router;

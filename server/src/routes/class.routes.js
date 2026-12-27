import { Router } from "express";
import Joi from "joi";

import { logActivity } from "../lib/activity.js";
import { choice, day, id, whole } from "../lib/fields.js";
import { photo, sendPhoto } from "../lib/photo.js";
import { departmentOnly, studentsIn } from "../lib/scope.js";
import { loadScope, loadTeaching, requireRole } from "../middleware/session.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { getAnalytics } from "../services/analytics.service.js";
import { getOptions } from "../services/department.service.js";
import { studentPhotos, teacherPhotos } from "../services/photo.service.js";
import { getMarksheet, getRegister, saveMarksheet, saveRegister } from "../services/register.service.js";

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
    courseId: optionalId("Course"),
    semesterId: optionalId("Semester"),
    subjectId: optionalId("Subject"),
    teacherId: optionalId("Teacher"),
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
  photo,
};

const router = Router();

/** Heads can look at any class in their department, admins at any class. Only the one who teaches it marks it. */
const staff = [requireRole("hod", "teacher", "admin"), loadScope];
const leaders = [requireRole("hod", "admin"), loadScope];
const head = [requireRole("hod"), loadScope];
const marking = [requireRole("hod", "teacher"), loadTeaching];

router.get("/options", staff, async (req, res) => {
  res.json({ success: true, data: await getOptions(req.scope, req.user) });
});

router.get("/analytics", staff, validateQuery(schemas.analytics), async (req, res) => {
  res.json({ success: true, data: await getAnalytics(req.scope, req.filters) });
});

router.get("/register", staff, validateQuery(schemas.registerQuery), async (req, res) => {
  res.json({ success: true, data: await getRegister(req.scope, req.filters, req.user) });
});

router.put("/register", marking, validateBody(schemas.register), async (req, res) => {
  await saveRegister(req.scope, req.body);
  await logActivity(req.user.id, "register.marked", "attendance", req.body.marks.length);
  res.json({ success: true, message: "Register saved." });
});

router.get("/marksheet", staff, validateQuery(schemas.marksheetQuery), async (req, res) => {
  res.json({ success: true, data: await getMarksheet(req.scope, req.filters, req.user) });
});

router.put("/marksheet", marking, validateBody(schemas.marksheet), async (req, res) => {
  await saveMarksheet(req.scope, req.body);
  await logActivity(req.user.id, "marks.entered", "result", req.body.marks.length);
  res.json({ success: true, message: "Marks saved." });
});

// A teacher sees the faces in their own classes. Only the head changes a photo.
router.get("/students/:id/photo", staff, async (req, res) => sendPhoto(req, res, await studentPhotos.get(studentsIn(req.scope), req.params.id)));
router.get("/teachers/:id/photo", leaders, async (req, res) => sendPhoto(req, res, await teacherPhotos.get(departmentOnly(req.scope), req.params.id)));

for (const [path, model, photos] of [["students", "student", studentPhotos], ["teachers", "teacher", teacherPhotos]]) {
  router.put(`/${path}/:id/photo`, head, validateBody(schemas.photo), async (req, res) => {
    const data = await photos.save(req.scope.departmentId, req.params.id, req.body.image);
    await logActivity(req.user.id, "record.updated", model);
    res.json({ success: true, message: "Photo saved.", data });
  });

  router.delete(`/${path}/:id/photo`, head, async (req, res) => {
    await photos.remove(req.scope.departmentId, req.params.id);
    await logActivity(req.user.id, "record.updated", model);
    res.json({ success: true, message: "Photo removed." });
  });
}

export default router;

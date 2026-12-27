import { Router } from "express";
import Joi from "joi";

import { logActivity } from "../lib/activity.js";
import { accountDecided, accountRemoved, headChanged, roleChanged } from "../lib/notify.js";
import { choice, id, text } from "../lib/fields.js";
import { sendPhoto } from "../lib/photo.js";
import { requireAdmin } from "../middleware/session.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import {
  createDepartment,
  deleteDepartment,
  deleteUser,
  getActivity,
  getDepartment,
  getOverview,
  getUserWithRecords,
  listDepartments,
  listUsers,
  signOutUser,
  updateDepartment,
  updateUser,
} from "../services/admin.service.js";
import { getUserPhoto } from "../services/profile.service.js";

const role = choice("Role", ["student", "teacher", "hod", "admin"]);

const department = Joi.object({
  name: text("Department name", { min: 2 }),
  code: text("Department code", { min: 2, max: 20 }).uppercase(),
  headId: id("Head").allow(null),
});

export const schemas = {
  users: Joi.object({
    page: Joi.number().integer().min(1).max(100000).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
    search: Joi.string().trim().max(100).allow(""),
    role: role.empty(""),
    status: choice("Status", ["waiting", "active", "suspended", "disapproved", "unconfirmed"]).empty(""),
    sortBy: Joi.valid("createdAt", "name", "email").default("createdAt"),
    sortOrder: Joi.valid("asc", "desc").default("desc"),
  }),
  update: Joi.object({
    // A teacher becomes a head of department by being given one, under /departments.
    role: choice("Role", ["student", "teacher", "admin"]),
    approval: choice("Approval", ["APPROVED", "DISAPPROVED"]),
    suspended: Joi.boolean().label("Suspended"),
  }).min(1),
  createDepartment: department.fork(["name", "code"], (field) => field.required()),
  updateDepartment: department.min(1).messages({ "object.min": "Send at least one field to update" }),
  activity: Joi.object({ days: Joi.number().valid(7, 30, 90).default(30) }),
};

const router = Router();

router.use(requireAdmin);

router.get("/overview", async (req, res) => {
  res.json({ success: true, data: await getOverview() });
});

router.get("/users", validateQuery(schemas.users), async (req, res) => {
  res.json({ success: true, ...(await listUsers(req.filters)) });
});

router.get("/users/:id", async (req, res) => {
  res.json({ success: true, data: await getUserWithRecords(req.params.id) });
});

router.get("/users/:id/photo", async (req, res) => sendPhoto(req, res, await getUserPhoto(req.params.id)));

router.patch("/users/:id", validateBody(schemas.update), async (req, res) => {
  const { before, user: data } = await updateUser(req.user, req.params.id, req.body);

  if (data.approval !== before.approval) {
    await logActivity(req.user.id, data.approval === "APPROVED" ? "admin.user.approved" : "admin.user.disapproved", "user");
    await accountDecided(data, data.approval);
  }
  if (Boolean(data.suspendedAt) !== Boolean(before.suspendedAt)) {
    await logActivity(req.user.id, data.suspendedAt ? "admin.user.suspended" : "admin.user.restored", "user");
  }
  if (data.role !== before.role) {
    await logActivity(req.user.id, "admin.user.updated", "user");
    if (before.department && data.role === "teacher") await headChanged({ name: before.department.name }, data);
    else if (data.approval === "APPROVED") await roleChanged(data);
  }
  res.json({ success: true, message: "User updated.", data });
});

router.post("/users/:id/sign-out", async (req, res) => {
  const count = await signOutUser(req.user, req.params.id);
  await logActivity(req.user.id, "admin.user.signed-out", "user");
  res.json({ success: true, message: "Signed out everywhere.", data: { count } });
});

router.delete("/users/:id", async (req, res) => {
  await deleteUser(req.user, req.params.id);
  await accountRemoved(req.params.id);
  await logActivity(req.user.id, "admin.user.deleted", "user");
  res.json({ success: true, message: "User deleted." });
});

router.get("/departments", async (req, res) => {
  res.json({ success: true, data: await listDepartments() });
});

router.get("/departments/:id", async (req, res) => {
  res.json({ success: true, data: await getDepartment(req.params.id) });
});

router.post("/departments", validateBody(schemas.createDepartment), async (req, res) => {
  const data = await createDepartment(req.body);
  await logActivity(req.user.id, "admin.department.created", "department");
  if (data.head) await headChanged(data);
  res.status(201).json({ success: true, message: "Department created.", data });
});

router.patch("/departments/:id", validateBody(schemas.updateDepartment), async (req, res) => {
  const { before, department: data } = await updateDepartment(req.params.id, req.body);
  await logActivity(req.user.id, "admin.department.updated", "department");
  if (before.head?.id !== data.head?.id) await headChanged(data, before.head);
  res.json({ success: true, message: "Department updated.", data });
});

router.delete("/departments/:id", async (req, res) => {
  const { name, head } = await deleteDepartment(req.params.id);
  if (head) await headChanged({ name }, head);
  await logActivity(req.user.id, "admin.department.deleted", "department");
  res.json({ success: true, message: "Department deleted." });
});

router.get("/activity", validateQuery(schemas.activity), async (req, res) => {
  res.json({ success: true, data: await getActivity(req.filters) });
});

export default router;

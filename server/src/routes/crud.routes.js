import { Router } from "express";

import { logActivity } from "../lib/activity.js";
import { createSchema, listSchema, updateSchema } from "../lib/schemas.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { crudService } from "../services/crud.service.js";

/** List, read, create, update and delete routes for one resource. */
export const crudRoutes = (resource) => {
  const router = Router();
  const service = crudService(resource);
  const { label, model } = resource;

  router.get("/", validateQuery(listSchema(resource)), async (req, res) => {
    res.json({ success: true, ...(await service.list(req.user.id, req.filters)) });
  });

  router.get("/:id", async (req, res) => {
    res.json({ success: true, data: await service.get(req.user.id, req.params.id) });
  });

  router.post("/", validateBody(createSchema(resource)), async (req, res) => {
    const data = await service.create(req.user.id, req.body);
    await logActivity(req.user.id, "record.created", model);
    res.status(201).json({ success: true, message: `${label} created.`, data });
  });

  const update = async (req, res) => {
    const data = await service.update(req.user.id, req.params.id, req.body);
    await logActivity(req.user.id, "record.updated", model);
    res.json({ success: true, message: `${label} updated.`, data });
  };

  router.put("/:id", validateBody(updateSchema(resource)), update);
  router.patch("/:id", validateBody(updateSchema(resource)), update);

  router.delete("/:id", async (req, res) => {
    await service.remove(req.user.id, req.params.id);
    await logActivity(req.user.id, "record.deleted", model);
    res.json({ success: true, message: `${label} deleted.` });
  });

  return router;
};

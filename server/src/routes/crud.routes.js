import { Router } from "express";

import { logActivity } from "../lib/activity.js";
import { forbidden } from "../lib/errors.js";
import { createSchema, listSchema, updateSchema } from "../lib/schemas.js";
import { loadScope, requireRole } from "../middleware/session.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { readersOf, writersOf } from "../resources/index.js";
import { crudService } from "../services/crud.service.js";

/** List, read, create, update and delete routes for one resource. */
export const crudRoutes = (resource) => {
  const router = Router();
  const service = crudService(resource);
  const { label, model, noCreate } = resource;
  const read = [requireRole(...readersOf(resource)), loadScope];
  const write = [requireRole(...writersOf(resource)), loadScope];

  router.get("/", read, validateQuery(listSchema(resource)), async (req, res) => {
    res.json({ success: true, ...(await service.list(req.scope, req.filters)) });
  });

  router.get("/:id", read, async (req, res) => {
    res.json({ success: true, data: await service.get(req.scope, req.params.id) });
  });

  if (noCreate) {
    router.post("/", () => {
      throw forbidden(noCreate);
    });
  } else {
    router.post("/", write, validateBody(createSchema(resource)), async (req, res) => {
      const data = await service.create(req.scope, req.body);
      await logActivity(req.user.id, "record.created", model);
      res.status(201).json({ success: true, message: `${label} created.`, data });
    });
  }

  const update = async (req, res) => {
    const data = await service.update(req.scope, req.params.id, req.body);
    await logActivity(req.user.id, "record.updated", model);
    res.json({ success: true, message: `${label} updated.`, data });
  };

  router.put("/:id", write, validateBody(updateSchema(resource)), update);
  router.patch("/:id", write, validateBody(updateSchema(resource)), update);

  router.delete("/:id", write, async (req, res) => {
    await service.remove(req.scope, req.params.id);
    await logActivity(req.user.id, "record.deleted", model);
    res.json({ success: true, message: `${label} deleted.` });
  });

  return router;
};

import { Router } from "express";

import { createSchema, listSchema, updateSchema } from "../lib/schemas.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { crudService } from "../services/crud.service.js";

/** List, read, create, update and delete routes for one resource. */
export const crudRoutes = (resource) => {
  const router = Router();
  const service = crudService(resource);
  const { label } = resource;

  const canRead = [authenticate, authorize("ADMIN", "TEACHER")];
  const canWrite = [authenticate, authorize("ADMIN")];

  router.get("/", canRead, validateQuery(listSchema(resource)), async (req, res) => {
    res.json({ success: true, ...(await service.list(req.filters)) });
  });

  router.get("/:id", canRead, async (req, res) => {
    res.json({ success: true, data: await service.get(req.params.id) });
  });

  router.post("/", canWrite, validateBody(createSchema(resource)), async (req, res) => {
    const data = await service.create(req.body);
    res.status(201).json({ success: true, message: `${label} created.`, data });
  });

  const update = async (req, res) => {
    const data = await service.update(req.params.id, req.body);
    res.json({ success: true, message: `${label} updated.`, data });
  };

  router.put("/:id", canWrite, validateBody(updateSchema(resource)), update);
  router.patch("/:id", canWrite, validateBody(updateSchema(resource)), update);

  router.delete("/:id", canWrite, async (req, res) => {
    await service.remove(req.params.id);
    res.json({ success: true, message: `${label} deleted.` });
  });

  return router;
};

import { Router } from "express";

import { authenticate, authorize } from "../middleware/auth.middleware.js";
import { resources } from "../resources/index.js";
import { getDashboardStats } from "../services/dashboard.service.js";
import authRoutes from "./auth.routes.js";
import { crudRoutes } from "./crud.routes.js";

const router = Router();

router.use("/auth", authRoutes);

for (const [path, resource] of Object.entries(resources)) {
  router.use(`/${path}`, crudRoutes(resource));
}

router.get("/dashboard/stats", authenticate, authorize("ADMIN"), async (req, res) => {
  res.json({ success: true, data: await getDashboardStats() });
});

export default router;

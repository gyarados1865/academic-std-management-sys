import { Router } from "express";

import { limitWrites, requireUser } from "../middleware/session.js";
import { resources } from "../resources/index.js";
import adminRoutes from "./admin.routes.js";
import { crudRoutes } from "./crud.routes.js";
import workspaceRoutes from "./workspace.routes.js";

const router = Router();

// Nothing below this line can be reached without signing in.
router.use(requireUser, limitWrites);

router.use("/admin", adminRoutes);
router.use(workspaceRoutes);

for (const [path, resource] of Object.entries(resources)) {
  router.use(`/${path}`, crudRoutes(resource));
}

export default router;

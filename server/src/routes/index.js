import { Router } from "express";

import { limitWrites, requireTeacher, requireUser } from "../middleware/session.js";
import { resources } from "../resources/index.js";
import accountRoutes from "./account.routes.js";
import adminRoutes from "./admin.routes.js";
import { crudRoutes } from "./crud.routes.js";
import notificationRoutes from "./notification.routes.js";
import studentRoutes from "./student.routes.js";
import workspaceRoutes from "./workspace.routes.js";

const router = Router();

// Nothing below this line can be reached without signing in to an approved account.
router.use(requireUser, limitWrites);

router.use("/admin", adminRoutes);
router.use("/student", studentRoutes);
router.use("/notifications", notificationRoutes);
router.use("/account", accountRoutes);

// Everything from here on works on the caller's own workspace.
router.use(requireTeacher);
router.use(workspaceRoutes);

for (const [path, resource] of Object.entries(resources)) {
  router.use(`/${path}`, crudRoutes(resource));
}

export default router;

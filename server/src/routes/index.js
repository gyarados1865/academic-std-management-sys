import { Router } from "express";

import { limitWrites, requireUser } from "../middleware/session.js";
import { resources } from "../resources/index.js";
import accountRoutes from "./account.routes.js";
import adminRoutes from "./admin.routes.js";
import classRoutes from "./class.routes.js";
import { crudRoutes } from "./crud.routes.js";
import departmentRoutes from "./department.routes.js";
import notificationRoutes from "./notification.routes.js";
import studentRoutes from "./student.routes.js";
import teacherRoutes from "./teacher.routes.js";

const router = Router();

// Nothing below this line can be reached without signing in to an approved account.
router.use(requireUser, limitWrites);

router.use("/notifications", notificationRoutes);
router.use("/account", accountRoutes);

// One portal each.
router.use("/admin", adminRoutes);
router.use("/student", studentRoutes);
router.use("/teacher", teacherRoutes);
router.use("/department", departmentRoutes);

// For heads and teachers. Each route says which, and only reaches what is theirs.
router.use(classRoutes);

for (const [path, resource] of Object.entries(resources)) {
  router.use(`/${path}`, crudRoutes(resource));
}

export default router;

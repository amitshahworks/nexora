import { Router } from "express";
import { Role } from "@prisma/client";

import { authMiddleware }
  from "../../middlewares/auth.middleware";
import { authorize }
  from "../../middlewares/authorize.middleware";

import {
  NotificationController,
} from "./notification.controller";

const router = Router();

const notificationController =
  new NotificationController();

router.use(
  authMiddleware,
  authorize(Role.ADMIN, Role.COUNSELOR, Role.VIEWER)
);

router.get(
  "/",
  notificationController.getNotifications
);

router.patch(
  "/:id/read",
  notificationController.markAsRead
);

router.patch(
  "/read-all",
  notificationController.markAllAsRead
);

export default router;
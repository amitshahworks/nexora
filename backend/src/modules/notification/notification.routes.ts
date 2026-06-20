import { Router } from "express";

import { authMiddleware }
  from "../../middlewares/auth.middleware";

import {
  NotificationController,
} from "./notification.controller";

const router = Router();

const notificationController =
  new NotificationController();

router.get(
  "/",
  authMiddleware,
  notificationController.getNotifications
);

router.patch(
  "/:id/read",
  authMiddleware,
  notificationController.markAsRead
);

router.patch(
  "/read-all",
  authMiddleware,
  notificationController.markAllAsRead
);

export default router;
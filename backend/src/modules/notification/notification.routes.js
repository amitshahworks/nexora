"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const notification_controller_1 = require("./notification.controller");
const router = (0, express_1.Router)();
const notificationController = new notification_controller_1.NotificationController();
router.get("/", auth_middleware_1.authMiddleware, notificationController.getNotifications);
router.patch("/:id/read", auth_middleware_1.authMiddleware, notificationController.markAsRead);
router.patch("/read-all", auth_middleware_1.authMiddleware, notificationController.markAllAsRead);
exports.default = router;
//# sourceMappingURL=notification.routes.js.map
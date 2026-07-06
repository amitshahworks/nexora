"use strict";
/**
 * Defines organization dashboard routes.
 *
 * These endpoints expose organization-scoped CRM metrics and must not be used
 * for platform-wide Super Admin analytics. Platform dashboard APIs should live
 * separately so tenant analytics and platform analytics remain isolated.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const authorize_middleware_1 = require("../../middlewares/authorize.middleware");
const dashboard_controller_1 = require("./dashboard.controller");
const router = (0, express_1.Router)();
const dashboardController = new dashboard_controller_1.DashboardController();
/**
 * Organization dashboard access is limited to users who belong to an
 * organization. Super Admins are intentionally excluded because they do not
 * have organization context and will use platform-specific dashboard routes.
 */
const ORGANIZATION_DASHBOARD_ROLES = [
    client_1.Role.ADMIN,
    client_1.Role.COUNSELOR,
    client_1.Role.VIEWER,
];
router.get("/stats", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ORGANIZATION_DASHBOARD_ROLES), dashboardController.getStats);
router.get("/sources", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ORGANIZATION_DASHBOARD_ROLES), dashboardController.getSources);
router.get("/activities", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ORGANIZATION_DASHBOARD_ROLES), dashboardController.getRecentActivities);
router.get("/pipeline", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ORGANIZATION_DASHBOARD_ROLES), dashboardController.getPipeline);
router.get("/followups/today", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ORGANIZATION_DASHBOARD_ROLES), dashboardController.getTodayFollowUps);
router.get("/followups/overdue", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ORGANIZATION_DASHBOARD_ROLES), dashboardController.getOverdueFollowUps);
router.get("/counselors", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ORGANIZATION_DASHBOARD_ROLES), dashboardController.getCounselorStats);
router.get("/trends", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ORGANIZATION_DASHBOARD_ROLES), dashboardController.getMonthlyTrends);
exports.default = router;
//# sourceMappingURL=dashboard.routes.js.map
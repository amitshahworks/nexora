/**
 * Defines organization dashboard routes.
 *
 * These endpoints expose organization-scoped CRM metrics and must not be used
 * for platform-wide Super Admin analytics. Platform dashboard APIs should live
 * separately so tenant analytics and platform analytics remain isolated.
 */

import { Router } from "express";
import { Role } from "@prisma/client";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { requireSubscriptionFeature } from "../subscription/subscription.middleware";
import { DashboardController } from "./dashboard.controller";

const router = Router();

const dashboardController = new DashboardController();

/**
 * Organization dashboard access is limited to users who belong to an
 * organization. Super Admins are intentionally excluded because they do not
 * have organization context and will use platform-specific dashboard routes.
 */
const ORGANIZATION_DASHBOARD_ROLES = [
  Role.ADMIN,
  Role.COUNSELOR,
  Role.VIEWER,
];

router.get(
  "/stats",
  authMiddleware,
  authorize(...ORGANIZATION_DASHBOARD_ROLES),
  dashboardController.getStats
);

router.get(
  "/sources",
  authMiddleware,
  authorize(...ORGANIZATION_DASHBOARD_ROLES),
  requireSubscriptionFeature("ADVANCED_ANALYTICS"),
  dashboardController.getSources
);

router.get(
  "/activities",
  authMiddleware,
  authorize(...ORGANIZATION_DASHBOARD_ROLES),
  dashboardController.getRecentActivities
);

router.get(
  "/pipeline",
  authMiddleware,
  authorize(...ORGANIZATION_DASHBOARD_ROLES),
  dashboardController.getPipeline
);

router.get(
  "/followups/today",
  authMiddleware,
  authorize(...ORGANIZATION_DASHBOARD_ROLES),
  dashboardController.getTodayFollowUps
);

router.get(
  "/followups/overdue",
  authMiddleware,
  authorize(...ORGANIZATION_DASHBOARD_ROLES),
  dashboardController.getOverdueFollowUps
);

router.get(
  "/counselors",
  authMiddleware,
  authorize(...ORGANIZATION_DASHBOARD_ROLES),
  requireSubscriptionFeature("ADVANCED_ANALYTICS"),
  dashboardController.getCounselorStats
);

router.get(
  "/trends",
  authMiddleware,
  authorize(...ORGANIZATION_DASHBOARD_ROLES),
  requireSubscriptionFeature("ADVANCED_ANALYTICS"),
  dashboardController.getMonthlyTrends
);

export default router;
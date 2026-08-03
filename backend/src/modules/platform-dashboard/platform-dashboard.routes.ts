/**
 * Defines platform-wide dashboard routes for NEXORA Super Admins.
 *
 * These endpoints can access data across organizations and must never be
 * available to organization Admin, Counselor, or Viewer roles.
 */

import {
  Role,
} from "@prisma/client";

import {
  Router,
} from "express";

import {
  authMiddleware,
} from "../../middlewares/auth.middleware";

import {
  authorize,
} from "../../middlewares/authorize.middleware";

import {
  PlatformDashboardController,
} from "./platform-dashboard.controller";

const router =
  Router();

const platformDashboardController =
  new PlatformDashboardController();

router.use(
  authMiddleware,
  authorize(
    Role.SUPER_ADMIN
  )
);

router.get(
  "/summary",
  platformDashboardController
    .getSummary
);

router.get(
  "/organizations/recent",
  platformDashboardController
    .getRecentOrganizations
);

router.get(
  "/activity",
  authMiddleware,
  authorize(Role.SUPER_ADMIN),
  platformDashboardController.getRecentActivity
);

router.get(
  "/health",
  authMiddleware,
  authorize(Role.SUPER_ADMIN),
  platformDashboardController.getSystemHealth
);

router.get(
  "/organizations/growth",
  platformDashboardController
    .getOrganizationGrowth
);

export default router;
import { Router } from "express";

import { authMiddleware }
  from "../../middlewares/auth.middleware";

import {
  DashboardController,
} from "./dashboard.controller";

const router = Router();

const dashboardController =
  new DashboardController();

router.get(
  "/stats",
  authMiddleware,
  dashboardController.getStats
);

router.get(
  "/sources",
  authMiddleware,
  dashboardController.getSources
);

router.get(
  "/followups/today",
  authMiddleware,
  dashboardController.getTodayFollowUps
);

router.get(
  "/counselors",
  authMiddleware,
  dashboardController.getCounselorStats
);

router.get(
  "/trends",
  authMiddleware,
  dashboardController.getMonthlyTrends
);

export default router;
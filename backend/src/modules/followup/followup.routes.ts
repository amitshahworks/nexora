import { Router } from "express";
import { Role } from "@prisma/client";

import { FollowUpController } from "./followup.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";

import {
  updateFollowUpStatusSchema,
} from "./followup.validation";

const router = Router();

const followUpController =
  new FollowUpController();

const FOLLOWUP_READ_ROLES = [
  Role.ADMIN,
  Role.COUNSELOR,
  Role.VIEWER,
];

router.get(
  "/",
  authMiddleware,
  authorize(...FOLLOWUP_READ_ROLES),
  followUpController.getAllFollowUps
);

router.get(
  "/today",
  authMiddleware,
  authorize(...FOLLOWUP_READ_ROLES),
  followUpController.getTodayFollowUps
);

router.get(
  "/upcoming",
  authMiddleware,
  authorize(...FOLLOWUP_READ_ROLES),
  followUpController.getUpcomingFollowUps
);

router.get(
  "/overdue",
  authMiddleware,
  authorize(...FOLLOWUP_READ_ROLES),
  followUpController.getOverdueFollowUps
);

router.patch(
  "/:id/status",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  validate(
    updateFollowUpStatusSchema
  ),
  followUpController.updateFollowUpStatus
);

router.patch(
  "/:id/complete",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  followUpController.markCompleted
);

router.delete(
  "/:id",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  followUpController.deleteFollowUp
);

export default router;
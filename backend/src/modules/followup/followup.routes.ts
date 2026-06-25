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

router.get(
  "/",
  authMiddleware,
  followUpController.getAllFollowUps
);

router.get(
  "/today",
  authMiddleware,
  followUpController.getTodayFollowUps
);

router.get(
  "/upcoming",
  authMiddleware,
  followUpController.getUpcomingFollowUps
);

router.get(
  "/overdue",
  authMiddleware,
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
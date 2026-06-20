import { Router } from "express";
import { Role } from "@prisma/client";

import { FollowUpController }
  from "./followup.controller";

import { authMiddleware }
  from "../../middlewares/auth.middleware";

import { authorize }
  from "../../middlewares/authorize.middleware";

import { validate }
  from "../../middlewares/validate.middleware";

import {
  createFollowUpSchema,
  updateFollowUpStatusSchema,
} from "./followup.validation";

const router = Router();

const followUpController =
  new FollowUpController();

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
  followUpController
    .updateFollowUpStatus
);

export default router;
import { Router } from "express";
import { Role } from "@prisma/client";

import { LeadController } from "./lead.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";

import { assignLeadSchema, createLeadSchema, updateLeadStatusSchema } from "./lead.validation";

const router = Router();

const leadController =
  new LeadController();

router.get(
  "/",
  authMiddleware,
  leadController.getLeads
);

router.get(
  "/:id/activities",
  authMiddleware,
  leadController.getLeadActivities
);

router.get(
  "/:id",
  authMiddleware,
  leadController.getLeadById
);

router.post(
  "/",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  validate(createLeadSchema),
  leadController.createLead
);

router.patch(
  "/:id/assign",
  authMiddleware,
  authorize(Role.ADMIN),
  validate(assignLeadSchema),
  leadController.assignLead
);

router.patch(
  "/:id/status",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  validate(updateLeadStatusSchema),
  leadController.updateLeadStatus
);


export default router;
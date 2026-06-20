import { FollowUpController } from "../followup/followup.controller";
import { createFollowUpSchema,} from "../followup/followup.validation"

import { Router } from "express";
import { Role } from "@prisma/client";

import { LeadController } from "./lead.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";

import { assignLeadSchema, createLeadSchema, updateLeadStatusSchema, createLeadNoteSchema } from "./lead.validation";

const router = Router();

const leadController =
  new LeadController();

const followUpController =
  new FollowUpController();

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

router.get(
  "/:id/notes",
  authMiddleware,
  leadController.getLeadNotes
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

router.post(
  "/:id/notes",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  validate(createLeadNoteSchema),
  leadController.createLeadNote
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

router.post(
  "/:id/followups",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  validate(
    createFollowUpSchema
  ),
  followUpController
    .createFollowUp
);

router.get(
  "/:id/followups",
  authMiddleware,
  followUpController
    .getLeadFollowUps
);




export default router;
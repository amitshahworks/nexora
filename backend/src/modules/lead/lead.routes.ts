import { FollowUpController } from "../followup/followup.controller";
import { createFollowUpSchema,} from "../followup/followup.validation"

import { Router } from "express";
import { Role } from "@prisma/client";

import { LeadController } from "./lead.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";

import { assignLeadSchema, createLeadSchema, updateLeadStatusSchema, updateLeadStageSchema, createLeadNoteSchema } from "./lead.validation";
import { upload } from "../../middlewares/upload.middleware";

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
  "/import",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  upload.single("file"),
  leadController.importLeads
);

router.get(
  "/export",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  leadController.exportLeads
);

router.get(
  "/pipeline",
  authMiddleware,
  leadController.getPipeline
);

router.get(
  "/:id/activities",
  authMiddleware,
  leadController.getLeadActivities
);

router.get(
  "/:id/notes",
  authMiddleware,
  leadController.getLeadNotes
);

router.get(
  "/:id/followups",
  authMiddleware,
  followUpController
    .getLeadFollowUps
);

router.get(
  "/:id",
  authMiddleware,
  leadController.getLeadById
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

router.patch(
  "/:id/stage",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  validate(updateLeadStageSchema),
  leadController.updateLeadStage
);





export default router;
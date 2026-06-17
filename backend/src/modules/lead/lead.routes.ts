import { Router } from "express";
import { Role } from "@prisma/client";

import { LeadController } from "./lead.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";

import { createLeadSchema } from "./lead.validation";

const router = Router();

const leadController =
  new LeadController();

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


export default router;
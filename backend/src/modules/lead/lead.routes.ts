/**
 * Lead module routes.
 *
 * These routes expose organization-scoped CRM lead operations. Route middleware
 * handles authentication, RBAC, file upload parsing, and request validation
 * before requests reach the controller.
 */

import { Router } from "express";
import { Role } from "@prisma/client";

import { FollowUpController } from "../followup/followup.controller";
import { createFollowUpSchema } from "../followup/followup.validation";

import { LeadController } from "./lead.controller";
import { PaymentController } from "../payment/payment.controller";
import {
  createPaymentSchema,
  updatePaymentSchema,
} from "../payment/payment.validation";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import {
  csvUpload,
  validateCsvUploadContent,
} from "../../middlewares/csv-upload.middleware";
import { csvImportRateLimiter } from "../../middlewares/rate-limit.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  requireCsvExportAllowed,
  requireSubscriptionFeature,
} from "../subscription/subscription.middleware";

import {
  assignLeadSchema,
  createLeadNoteSchema,
  createLeadSchema,
  updateLeadSchema,
  updateLeadStageSchema,
  updateLeadStatusSchema,
} from "./lead.validation";

const router = Router();

const leadController = new LeadController();
const followUpController = new FollowUpController();
const paymentController = new PaymentController();

/**
 * Read access for organization CRM leads.
 *
 * Counselors are further restricted inside the service layer to only their
 * assigned leads. Viewers are read-only.
 */
const LEAD_READ_ROLES = [
  Role.ADMIN,
  Role.COUNSELOR,
  Role.VIEWER,
];

/**
 * Write access for lead creation and updates.
 */
const LEAD_WRITE_ROLES = [
  Role.ADMIN,
  Role.COUNSELOR,
];

/**
 * Bulk data operations are restricted to organization admins.
 */
const LEAD_ADMIN_ROLES = [
  Role.ADMIN,
];

router.get(
  "/",
  authMiddleware,
  authorize(...LEAD_READ_ROLES),
  leadController.getLeads
);

router.post(
  "/",
  authMiddleware,
  authorize(...LEAD_WRITE_ROLES),
  validate(createLeadSchema),
  leadController.createLead
);

router.post(
  "/import",
  authMiddleware,
  authorize(...LEAD_ADMIN_ROLES),
  requireSubscriptionFeature("CSV_IMPORT_EXPORT"),
  csvImportRateLimiter,
  csvUpload,
  validateCsvUploadContent,
  leadController.importLeads
);

router.get(
  "/export",
  authMiddleware,
  authorize(...LEAD_ADMIN_ROLES),
  requireCsvExportAllowed,
  leadController.exportLeads
);

router.get(
  "/pipeline",
  authMiddleware,
  authorize(...LEAD_READ_ROLES),
  leadController.getPipeline
);

router.get(
  "/:id/activities",
  authMiddleware,
  authorize(...LEAD_READ_ROLES),
  leadController.getLeadActivities
);

router.get(
  "/:id/notes",
  authMiddleware,
  authorize(...LEAD_READ_ROLES),
  leadController.getLeadNotes
);

router.get(
  "/:id/followups",
  authMiddleware,
  authorize(...LEAD_READ_ROLES),
  followUpController.getLeadFollowUps
);

router.get(
  "/:id",
  authMiddleware,
  authorize(...LEAD_READ_ROLES),
  leadController.getLeadById
);

router.patch(
  "/:id",
  authMiddleware,
  authorize(...LEAD_WRITE_ROLES),
  validate(updateLeadSchema),
  leadController.updateLead
);

router.delete(
  "/:id",
  authMiddleware,
  authorize(Role.ADMIN),
  leadController.deleteLead
);

router.post(
  "/:id/notes",
  authMiddleware,
  authorize(...LEAD_WRITE_ROLES),
  validate(createLeadNoteSchema),
  leadController.createLeadNote
);

router.post(
  "/:id/followups",
  authMiddleware,
  authorize(...LEAD_WRITE_ROLES),
  validate(createFollowUpSchema),
  followUpController.createFollowUp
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
  authorize(...LEAD_WRITE_ROLES),
  validate(updateLeadStatusSchema),
  leadController.updateLeadStatus
);

router.patch(
  "/:id/stage",
  authMiddleware,
  authorize(...LEAD_WRITE_ROLES),
  validate(updateLeadStageSchema),
  leadController.updateLeadStage
);

router.get(
  "/:id/payments",
  authMiddleware,
  authorize(...LEAD_READ_ROLES),
  paymentController.getLeadPayments
);

router.post(
  "/:id/payments",
  authMiddleware,
  authorize(...LEAD_WRITE_ROLES),
  requireSubscriptionFeature("ADMISSION_PAYMENTS"),
  validate(createPaymentSchema),
  paymentController.createLeadPayment
);

router.patch(
  "/:id/payments/:paymentId",
  authMiddleware,
  authorize(...LEAD_WRITE_ROLES),
  requireSubscriptionFeature("ADMISSION_PAYMENTS"),
  validate(updatePaymentSchema),
  paymentController.updateLeadPayment
);

export default router;

import { Role } from "@prisma/client";
import { Router } from "express";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { requireSubscriptionFeature } from "../subscription/subscription.middleware";

import { CommunicationController } from "./communication.controller";
import {
  createProviderSchema,
  initiateVoiceCallSchema,
  sendWhatsAppMessageSchema,
  updateCallOutcomeSchema,
  updateProviderSchema,
} from "./communication.validation";

const router = Router();
const communicationController = new CommunicationController();

const COMMUNICATION_ROLES = [Role.ADMIN, Role.COUNSELOR];

router.get(
  "/providers",
  authMiddleware,
  authorize(Role.ADMIN),
  communicationController.getProviders
);

router.post(
  "/providers",
  authMiddleware,
  authorize(Role.ADMIN),
  validate(createProviderSchema),
  communicationController.createProvider
);

router.patch(
  "/providers/:id",
  authMiddleware,
  authorize(Role.ADMIN),
  validate(updateProviderSchema),
  communicationController.updateProvider
);

router.delete(
  "/providers/:id",
  authMiddleware,
  authorize(Role.ADMIN),
  communicationController.deleteProvider
);

router.get(
  "/leads/:leadId/logs",
  authMiddleware,
  authorize(Role.ADMIN, Role.COUNSELOR, Role.VIEWER),
  communicationController.getLeadCommunicationLogs
);

router.post(
  "/whatsapp/send",
  authMiddleware,
  authorize(...COMMUNICATION_ROLES),
  requireSubscriptionFeature("WHATSAPP_INTEGRATION"),
  validate(sendWhatsAppMessageSchema),
  communicationController.sendWhatsAppMessage
);

router.post(
  "/voice/initiate",
  authMiddleware,
  authorize(...COMMUNICATION_ROLES),
  requireSubscriptionFeature("AI_ADMISSION_CALLING"),
  validate(initiateVoiceCallSchema),
  communicationController.initiateVoiceCall
);

router.patch(
  "/logs/:logId/outcome",
  authMiddleware,
  authorize(...COMMUNICATION_ROLES),
  validate(updateCallOutcomeSchema),
  communicationController.updateCallOutcome
);

router.post("/voice/twiml", communicationController.handleTwilioVoiceTurn);
router.get("/webhooks/meta", communicationController.verifyMetaWebhook);
router.post("/webhooks/meta", communicationController.handleMetaWebhook);
router.post("/webhooks/twilio", communicationController.handleTwilioWebhook);

export default router;

import {
  Role,
} from "@prisma/client";

import {
  Router,
} from "express";

import {
  authMiddleware,
} from "../../middlewares/auth.middleware";

import {
  authorize,
} from "../../middlewares/authorize.middleware";

import {
  validate,
} from "../../middlewares/validate.middleware";

import {
  CommunicationController,
} from "./communication.controller";

import {
  initiateVoiceCallSchema,
  sendWhatsAppMessageSchema,
} from "./communication.validation";

const router =
  Router();

const communicationController =
  new CommunicationController();

const COMMUNICATION_ROLES = [
  Role.ADMIN,
  Role.COUNSELOR,
];

router.get(
  "/leads/:leadId/logs",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR,
    Role.VIEWER
  ),
  communicationController
    .getLeadCommunicationLogs
);

router.post(
  "/whatsapp/send",
  authMiddleware,
  authorize(
    ...COMMUNICATION_ROLES
  ),
  validate(
    sendWhatsAppMessageSchema
  ),
  communicationController
    .sendWhatsAppMessage
);

router.post(
  "/voice/initiate",
  authMiddleware,
  authorize(
    ...COMMUNICATION_ROLES
  ),
  validate(
    initiateVoiceCallSchema
  ),
  communicationController
    .initiateVoiceCall
);



export default router;
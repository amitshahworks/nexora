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
import { requireSubscriptionFeature } from "../subscription/subscription.middleware";

import {
  MessageTemplateController,
} from "./message-template.controller";

import {
  createMessageTemplateSchema,
  updateMessageTemplateSchema,
} from "./message-template.validation";

const router =
  Router();

const messageTemplateController =
  new MessageTemplateController();

router.use(
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR,
    Role.VIEWER
  )
);

router.get(
  "/",
  messageTemplateController
    .getTemplates
);

router.get(
  "/:id",
  messageTemplateController
    .getTemplateById
);

router.post(
  "/",
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  requireSubscriptionFeature("MESSAGE_TEMPLATES"),
  validate(
    createMessageTemplateSchema
  ),
  messageTemplateController
    .createTemplate
);

router.patch(
  "/:id",
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  requireSubscriptionFeature("MESSAGE_TEMPLATES"),
  validate(
    updateMessageTemplateSchema
  ),
  messageTemplateController
    .updateTemplate
);

router.delete(
  "/:id",
  authorize(
    Role.ADMIN
  ),
  requireSubscriptionFeature("MESSAGE_TEMPLATES"),
  messageTemplateController
    .deleteTemplate
);

export default router;
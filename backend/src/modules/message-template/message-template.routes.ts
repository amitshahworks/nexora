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
  messageTemplateController
    .deleteTemplate
);

export default router;
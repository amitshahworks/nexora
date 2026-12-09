import { Router } from "express";
import { Role } from "@prisma/client";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { documentUpload } from "../../middlewares/upload.middleware";
import { requireLeadParamAccess } from "../../middlewares/lead-access.middleware";
import { requireSubscriptionFeature } from "../subscription/subscription.middleware";

import { DocumentController } from "./document.controller";

const router = Router();

const documentController =
  new DocumentController();

router.get(
  "/documents",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR,
    Role.VIEWER
  ),
  documentController.getDocuments
);

router.post(
  "/leads/:id/documents",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  requireSubscriptionFeature("DOCUMENTS"),
  requireLeadParamAccess("id"),
  documentUpload,
  documentController.uploadDocument
);

router.get(
  "/documents/:documentId/download",
  documentController.downloadDocument
);

router.get(
  "/leads/:id/documents",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR,
    Role.VIEWER
  ),
  documentController.getLeadDocuments
);

router.delete(
  "/documents/:documentId",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  requireSubscriptionFeature("DOCUMENTS"),
  documentController.deleteDocument
);

export default router;

import { Router } from "express";
import { Role } from "@prisma/client";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { upload } from "../../middlewares/upload.middleware";

import { DocumentController } from "./document.controller";

const router = Router();

const documentController =
  new DocumentController();

router.post(
  "/leads/:id/documents",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  upload.single("file"),
  documentController.uploadDocument
);

router.get(
  "/leads/:id/documents",
  authMiddleware,
  documentController.getLeadDocuments
);

router.delete(
  "/documents/:documentId",
  authMiddleware,
  authorize(
    Role.ADMIN,
    Role.COUNSELOR
  ),
  documentController.deleteDocument
);

export default router;
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const authorize_middleware_1 = require("../../middlewares/authorize.middleware");
const upload_middleware_1 = require("../../middlewares/upload.middleware");
const document_controller_1 = require("./document.controller");
const router = (0, express_1.Router)();
const documentController = new document_controller_1.DocumentController();
router.post("/leads/:id/documents", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(client_1.Role.ADMIN, client_1.Role.COUNSELOR), upload_middleware_1.upload.single("file"), documentController.uploadDocument);
router.get("/leads/:id/documents", auth_middleware_1.authMiddleware, documentController.getLeadDocuments);
router.delete("/documents/:documentId", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(client_1.Role.ADMIN, client_1.Role.COUNSELOR), documentController.deleteDocument);
exports.default = router;
//# sourceMappingURL=document.routes.js.map
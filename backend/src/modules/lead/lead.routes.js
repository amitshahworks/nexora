"use strict";
/**
 * Lead module routes.
 *
 * These routes expose organization-scoped CRM lead operations. Route middleware
 * handles authentication, RBAC, file upload parsing, and request validation
 * before requests reach the controller.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const followup_controller_1 = require("../followup/followup.controller");
const followup_validation_1 = require("../followup/followup.validation");
const lead_controller_1 = require("./lead.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const authorize_middleware_1 = require("../../middlewares/authorize.middleware");
const upload_middleware_1 = require("../../middlewares/upload.middleware");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const lead_validation_1 = require("./lead.validation");
const router = (0, express_1.Router)();
const leadController = new lead_controller_1.LeadController();
const followUpController = new followup_controller_1.FollowUpController();
/**
 * Read access for organization CRM leads.
 *
 * Counselors are further restricted inside the service layer to only their
 * assigned leads. Viewers are read-only.
 */
const LEAD_READ_ROLES = [
    client_1.Role.ADMIN,
    client_1.Role.COUNSELOR,
    client_1.Role.VIEWER,
];
/**
 * Write access for lead creation and updates.
 */
const LEAD_WRITE_ROLES = [
    client_1.Role.ADMIN,
    client_1.Role.COUNSELOR,
];
/**
 * Bulk data operations are restricted to organization admins.
 */
const LEAD_ADMIN_ROLES = [
    client_1.Role.ADMIN,
];
router.get("/", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_READ_ROLES), leadController.getLeads);
router.post("/", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_WRITE_ROLES), (0, validate_middleware_1.validate)(lead_validation_1.createLeadSchema), leadController.createLead);
router.post("/import", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_ADMIN_ROLES), upload_middleware_1.upload.single("file"), leadController.importLeads);
router.get("/export", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_ADMIN_ROLES), leadController.exportLeads);
router.get("/pipeline", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_READ_ROLES), leadController.getPipeline);
router.get("/:id/activities", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_READ_ROLES), leadController.getLeadActivities);
router.get("/:id/notes", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_READ_ROLES), leadController.getLeadNotes);
router.get("/:id/followups", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_READ_ROLES), followUpController.getLeadFollowUps);
router.get("/:id", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_READ_ROLES), leadController.getLeadById);
router.patch("/:id", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_WRITE_ROLES), (0, validate_middleware_1.validate)(lead_validation_1.updateLeadSchema), leadController.updateLead);
router.delete("/:id", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(client_1.Role.ADMIN), leadController.deleteLead);
router.post("/:id/notes", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_WRITE_ROLES), (0, validate_middleware_1.validate)(lead_validation_1.createLeadNoteSchema), leadController.createLeadNote);
router.post("/:id/followups", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_WRITE_ROLES), (0, validate_middleware_1.validate)(followup_validation_1.createFollowUpSchema), followUpController.createFollowUp);
router.patch("/:id/assign", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(client_1.Role.ADMIN), (0, validate_middleware_1.validate)(lead_validation_1.assignLeadSchema), leadController.assignLead);
router.patch("/:id/status", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_WRITE_ROLES), (0, validate_middleware_1.validate)(lead_validation_1.updateLeadStatusSchema), leadController.updateLeadStatus);
router.patch("/:id/stage", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...LEAD_WRITE_ROLES), (0, validate_middleware_1.validate)(lead_validation_1.updateLeadStageSchema), leadController.updateLeadStage);
exports.default = router;
//# sourceMappingURL=lead.routes.js.map
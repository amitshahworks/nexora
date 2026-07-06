"use strict";
/**
 * Organization management routes.
 *
 * These endpoints are reserved for platform-level administration and are
 * accessible only to Super Admin users. Organizations represent customer
 * tenants, so all lifecycle operations are performed through this module.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const organization_controller_1 = require("./organization.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const authorize_middleware_1 = require("../../middlewares/authorize.middleware");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const organization_validation_1 = require("./organization.validation");
const router = (0, express_1.Router)();
const organizationController = new organization_controller_1.OrganizationController();
/**
 * Platform-level access.
 * Every endpoint in this module is restricted to Super Admin.
 */
router.use(auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(client_1.Role.SUPER_ADMIN));
/**
 * Returns a paginated list of organizations.
 */
router.get("/", organizationController.getOrganizations);
/**
 * Returns detailed information about a single organization.
 */
router.get("/:id", organizationController.getOrganizationById);
/**
 * Creates a new organization along with its first Admin user.
 */
router.post("/", (0, validate_middleware_1.validate)(organization_validation_1.createOrganizationSchema), organizationController.createOrganization);
/**
 * Updates organization details.
 */
router.patch("/:id", (0, validate_middleware_1.validate)(organization_validation_1.updateOrganizationSchema), organizationController.updateOrganization);
/**
 * Activates or suspends an organization.
 */
router.patch("/:id/status", (0, validate_middleware_1.validate)(organization_validation_1.updateOrganizationStatusSchema), organizationController.updateOrganizationStatus);
exports.default = router;
//# sourceMappingURL=organization.routes.js.map
/**
 * Organization management routes.
 *
 * These endpoints are reserved for platform-level administration and are
 * accessible only to Super Admin users. Organizations represent customer
 * tenants, so all lifecycle operations are performed through this module.
 */

import { Router } from "express";
import { Role } from "@prisma/client";

import { OrganizationController } from "./organization.controller";

import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";

import {
  createOrganizationSchema,
  updateOrganizationSchema,
  updateOrganizationStatusSchema,
} from "./organization.validation";

const router = Router();

const organizationController = new OrganizationController();

/**
 * Platform-level access.
 * Every endpoint in this module is restricted to Super Admin.
 */
router.use(
  authMiddleware,
  authorize(Role.SUPER_ADMIN)
);

/**
 * Returns a paginated list of organizations.
 */
router.get(
  "/",
  organizationController.getOrganizations
);

/**
 * Returns detailed information about a single organization.
 */
router.get(
  "/:id",
  organizationController.getOrganizationById
);

/**
 * Creates a new organization along with its first Admin user.
 */
router.post(
  "/",
  validate(createOrganizationSchema),
  organizationController.createOrganization
);

/**
 * Updates organization details.
 */
router.patch(
  "/:id",
  validate(updateOrganizationSchema),
  organizationController.updateOrganization
);

/**
 * Activates or suspends an organization.
 */
router.patch(
  "/:id/status",
  validate(updateOrganizationStatusSchema),
  organizationController.updateOrganizationStatus
);

router.get(
  "/:id/subscription",
  organizationController.getOrganizationSubscription
);

router.patch(
  "/:id/subscription",
  organizationController.updateOrganizationSubscription
);

export default router;
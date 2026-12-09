/**
 * Handles HTTP requests for platform-level organization management.
 *
 * Organization controllers remain thin and delegate all business rules to
 * OrganizationService. Routes are restricted to Super Admin users, while this
 * layer handles request-to-service orchestration and response formatting.
 */

import { Request, Response } from "express";

import { ApiResponse } from "../../utils/api-response";
import { asyncHandler } from "../../utils/async-handler";
import { subscriptionService } from "../subscription/subscription.service";
import { superAdminUpdateSubscriptionSchema } from "../subscription/subscription.validation";
import { AppError } from "../../utils/app-error";
import { OrganizationService } from "./organization.service";

export class OrganizationController {
  private organizationService = new OrganizationService();

  /**
   * Returns a paginated list of organizations for the platform dashboard.
   */
  getOrganizations = asyncHandler(async (req: Request, res: Response) => {
    const organizations = await this.organizationService.getOrganizations(
      req.query
    );

    return ApiResponse.success(res, organizations);
  });

  /**
   * Returns detailed information for a single organization.
   */
  getOrganizationById = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = req.params.id as string;

    const organization = await this.organizationService.getOrganizationById(
      organizationId
    );

    return ApiResponse.success(res, organization);
  });

  /**
   * Creates a new organization and its first Admin user.
   */
  createOrganization = asyncHandler(async (req: Request, res: Response) => {
    const organization = await this.organizationService.createOrganization(
      req.body,
      req.user?.userId
    );

    return ApiResponse.success(res, organization, 201);
  });

  /**
   * Updates platform-managed organization fields.
   */
  updateOrganization = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = req.params.id as string;

    const organization = await this.organizationService.updateOrganization(
      organizationId,
      req.body,
      req.user?.userId
    );

    return ApiResponse.success(res, organization);
  });

  /**
   * Activates or suspends an organization.
   */
  updateOrganizationStatus = asyncHandler(
    async (req: Request, res: Response) => {
      const organizationId = req.params.id as string;

      const organization =
        await this.organizationService.updateOrganizationStatus(
          organizationId,
          req.body,
          req.user?.userId
        );

      return ApiResponse.success(res, organization);
    }
  );

  getOrganizationSubscription = asyncHandler(
    async (req: Request, res: Response) => {
      const organizationId = req.params.id as string;
      const [summary, payments, auditLogs] = await Promise.all([
        subscriptionService.getOrganizationSubscriptionSummary(organizationId),
        subscriptionService.getPaymentHistory(organizationId),
        subscriptionService.getSubscriptionAuditHistory(organizationId),
      ]);

      return ApiResponse.success(res, {
        summary,
        payments,
        auditLogs,
      });
    }
  );

  updateOrganizationSubscription = asyncHandler(
    async (req: Request, res: Response) => {
      const organizationId = req.params.id as string;
      const userId = req.user?.userId;
      if (!userId) {
        throw new AppError("Unauthorized", 401);
      }

      const parsed = superAdminUpdateSubscriptionSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message || "Invalid subscription update payload",
          400
        );
      }

      const summary = await subscriptionService.assignOrganizationSubscription(
        organizationId,
        userId,
        parsed.data
      );

      return ApiResponse.success(res, summary);
    }
  );
}
/**
 * Handles HTTP requests for CRM follow-up operations.
 *
 * Follow-ups are organization-scoped CRM tasks. The controller validates
 * organization context before forwarding requests to the service layer.
 */

import { Request, Response } from "express";
import { FollowUpStatus } from "@prisma/client";

import { ApiResponse } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import { asyncHandler } from "../../utils/async-handler";
import { FollowUpService } from "./followup.service";

export class FollowUpController {
  private followUpService = new FollowUpService();

  /**
   * Returns the authenticated user's organization context.
   */
  private getOrganizationId(req: Request): string {
    if (!req.user.organizationId) {
      throw new AppError("Organization context is required", 403);
    }

    return req.user.organizationId;
  }

  createFollowUp = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUp = await this.followUpService.createFollowUp(
      organizationId,
      req.params.id as string,
      req.user.userId,
      req.body
    );

    return ApiResponse.success(res, followUp, 201);
  });

  getLeadFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUps = await this.followUpService.getLeadFollowUps(
      organizationId,
      req.params.id as string
    );

    return ApiResponse.success(res, followUps);
  });

  updateFollowUpStatus = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUp = await this.followUpService.updateFollowUpStatus(
      organizationId,
      req.params.id as string,
      req.body.status as FollowUpStatus
    );

    return ApiResponse.success(res, followUp);
  });

  getAllFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUps = await this.followUpService.getAllFollowUps(
      organizationId
    );

    return ApiResponse.success(res, followUps);
  });

  getTodayFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUps = await this.followUpService.getTodayFollowUps(
      organizationId
    );

    return ApiResponse.success(res, followUps);
  });

  getUpcomingFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUps = await this.followUpService.getUpcomingFollowUps(
      organizationId
    );

    return ApiResponse.success(res, followUps);
  });

  getOverdueFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUps = await this.followUpService.getOverdueFollowUps(
      organizationId
    );

    return ApiResponse.success(res, followUps);
  });

  deleteFollowUp = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const result = await this.followUpService.deleteFollowUp(
      organizationId,
      req.params.id as string
    );

    return ApiResponse.success(res, result);
  });

  markCompleted = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUp = await this.followUpService.markCompleted(
      organizationId,
      req.params.id as string
    );

    return ApiResponse.success(res, followUp);
  });
}
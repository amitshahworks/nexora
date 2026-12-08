/**
 * Handles HTTP requests for CRM follow-up operations.
 *
 * Follow-ups are organization-scoped CRM tasks. The controller validates
 * organization context before forwarding requests to the service layer.
 */

import { Request, Response } from "express";
import { FollowUpStatus } from "@prisma/client";
import { LeadAccessContext } from "../lead/lead.helper";

import { ApiResponse } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import { asyncHandler } from "../../utils/async-handler";
import { FollowUpService } from "./followup.service";

export class FollowUpController {
  private followUpService = new FollowUpService();

  /**
   * Returns the authenticated user's organization context.
   */
  private getAccessContext(req: Request): LeadAccessContext {
    if (!req.user.organizationId) {
      throw new AppError("Organization context is required", 403);
    }

    return {
      organizationId: req.user.organizationId,
      userId: req.user.userId,
      role: req.user.role,
    };
  }

  createFollowUp = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUp = await this.followUpService.createFollowUp(
      context,
      req.params.id as string,
      req.body
    );

    return ApiResponse.success(res, followUp, 201);
  });

  getLeadFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUps = await this.followUpService.getLeadFollowUps(
      context,
      req.params.id as string
    );

    return ApiResponse.success(res, followUps);
  });

  updateFollowUpStatus = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUp = await this.followUpService.updateFollowUpStatus(
      context,
      req.params.id as string,
      req.body.status as FollowUpStatus
    );

    return ApiResponse.success(res, followUp);
  });

  getAllFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUps = await this.followUpService.getAllFollowUps(
      context
    );

    return ApiResponse.success(res, followUps);
  });

  getTodayFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUps = await this.followUpService.getTodayFollowUps(
      context
    );

    return ApiResponse.success(res, followUps);
  });

  getUpcomingFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUps = await this.followUpService.getUpcomingFollowUps(
      context
    );

    return ApiResponse.success(res, followUps);
  });

  getOverdueFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUps = await this.followUpService.getOverdueFollowUps(
      context
    );

    return ApiResponse.success(res, followUps);
  });

  deleteFollowUp = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const result = await this.followUpService.deleteFollowUp(
      context,
      req.params.id as string
    );

    return ApiResponse.success(res, result);
  });

  markCompleted = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUp = await this.followUpService.markCompleted(
      context,
      req.params.id as string
    );

    return ApiResponse.success(res, followUp);
  });
}

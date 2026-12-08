/**
 * Handles organization dashboard HTTP requests.
 *
 * Dashboard endpoints are organization-scoped. The controller validates that
 * the authenticated user has an organization context before delegating to the
 * service layer, where all dashboard queries remain tenant-isolated.
 */

import { Request, Response } from "express";

import { ApiResponse } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import { asyncHandler } from "../../utils/async-handler";
import { DashboardService } from "./dashboard.service";
import { LeadAccessContext } from "../lead/lead.helper";

export class DashboardController {
  private dashboardService = new DashboardService();

  /**
   * Ensures dashboard requests are executed only within an organization.
   *
   * Super Admin users do not belong to an organization and should use the
   * future Platform Dashboard instead of organization dashboard endpoints.
   */
  private getOrganizationId(req: Request): string {
    if (!req.user.organizationId) {
      throw new AppError("Organization context is required", 403);
    }

    return req.user.organizationId;
  }

  private getAccessContext(req: Request): LeadAccessContext {
    return {
      organizationId: this.getOrganizationId(req),
      userId: req.user.userId,
      role: req.user.role,
    };
  }

  getStats = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const stats = await this.dashboardService.getStats(context);

    return ApiResponse.success(res, stats);
  });

  getSources = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const sources = await this.dashboardService.getSources(context);

    return ApiResponse.success(res, sources);
  });

  getPipeline = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const pipeline = await this.dashboardService.getPipeline(context);

    return ApiResponse.success(res, pipeline);
  });

  getRecentActivities = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const activities = await this.dashboardService.getRecentActivities(
      context
    );

    return ApiResponse.success(res, activities);
  });

  getTodayFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUps = await this.dashboardService.getTodayFollowUps(
      context
    );

    return ApiResponse.success(res, followUps);
  });

  getOverdueFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const followUps = await this.dashboardService.getOverdueFollowUps(
      context
    );

    return ApiResponse.success(res, followUps);
  });

  getCounselorStats = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const counselors = await this.dashboardService.getCounselorStats(context);

    return ApiResponse.success(res, counselors);
  });

  getMonthlyTrends = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const trends = await this.dashboardService.getMonthlyTrends(context);

    return ApiResponse.success(res, trends);
  });
}

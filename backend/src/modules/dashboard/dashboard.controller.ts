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

  getStats = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const stats = await this.dashboardService.getStats(organizationId);

    return ApiResponse.success(res, stats);
  });

  getSources = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const sources = await this.dashboardService.getSources(organizationId);

    return ApiResponse.success(res, sources);
  });

  getPipeline = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const pipeline = await this.dashboardService.getPipeline(organizationId);

    return ApiResponse.success(res, pipeline);
  });

  getRecentActivities = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const activities = await this.dashboardService.getRecentActivities(
      organizationId
    );

    return ApiResponse.success(res, activities);
  });

  getTodayFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUps = await this.dashboardService.getTodayFollowUps(
      organizationId
    );

    return ApiResponse.success(res, followUps);
  });

  getOverdueFollowUps = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const followUps = await this.dashboardService.getOverdueFollowUps(
      organizationId
    );

    return ApiResponse.success(res, followUps);
  });

  getCounselorStats = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const counselors = await this.dashboardService.getCounselorStats(
      organizationId
    );

    return ApiResponse.success(res, counselors);
  });

  getMonthlyTrends = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const trends = await this.dashboardService.getMonthlyTrends(organizationId);

    return ApiResponse.success(res, trends);
  });
}
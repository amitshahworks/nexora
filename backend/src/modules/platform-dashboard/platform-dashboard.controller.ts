/**
 * Handles platform dashboard requests for authenticated Super Admin users.
 *
 * Tenant-specific dashboard logic must remain in the organization dashboard
 * module. This controller exposes only cross-tenant platform analytics.
 */

import {
  Request,
  Response,
} from "express";

import {
  ApiResponse,
} from "../../utils/api-response";

import {
  asyncHandler,
} from "../../utils/async-handler";

import {
  PlatformDashboardService,
} from "./platform-dashboard.service";

export class PlatformDashboardController {
  private platformDashboardService =
    new PlatformDashboardService();

  /**
   * Returns platform-wide organization, user, lead, and plan statistics.
   */
  getSummary = asyncHandler(
    async (
      _req: Request,
      res: Response
    ) => {
      const summary =
        await this.platformDashboardService
          .getSummary();

      return ApiResponse.success(
        res,
        summary
      );
    }
  );

  /**
   * Returns the latest tenant organizations created on the platform.
   */
  getRecentOrganizations =
    asyncHandler(
      async (
        _req: Request,
        res: Response
      ) => {
        const organizations =
          await this
            .platformDashboardService
            .getRecentOrganizations();

        return ApiResponse.success(
          res,
          organizations
        );
      }
    );

    /**
 * Returns the latest platform-level activity for the Super Admin dashboard.
 */
getRecentActivity = asyncHandler(
  async (_req: Request, res: Response) => {
    const activity =
      await this.platformDashboardService.getRecentActivity();

    return ApiResponse.success(
      res,
      activity
    );
  }
);


/**
 * Returns runtime health information for the platform dashboard.
 */
getSystemHealth = asyncHandler(
  async (_req: Request, res: Response) => {
    const health =
      await this.platformDashboardService.getSystemHealth();

    return ApiResponse.success(
      res,
      health
    );
  }
);

/**
 * Returns monthly organization creation and cumulative growth metrics.
 */
getOrganizationGrowth =
  asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {
      const requestedMonths =
        Number(
          req.query.months ??
            6
        );

      const months =
        Number.isFinite(
          requestedMonths
        )
          ? Math.trunc(requestedMonths)
          : 6;

      const growth =
        await this
          .platformDashboardService
          .getOrganizationGrowth(
            months
          );

      return ApiResponse.success(
        res,
        growth
      );
    }
  );
}
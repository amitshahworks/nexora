import {
  Request,
  Response,
} from "express";

import { asyncHandler }
  from "../../utils/async-handler";

import { DashboardService }
  from "./dashboard.service";

export class DashboardController {

  private dashboardService =
    new DashboardService();

  getStats =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const stats =
          await this.dashboardService
            .getStats(
              req.user.organizationId
            );

        return res.status(200).json({
          success: true,
          data: stats,
        });
      }
    );

  getSources =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const sources =
          await this.dashboardService
            .getSources(
              req.user.organizationId
            );

        return res.status(200).json({
          success: true,
          data: sources,
        });
      }
    );

  getTodayFollowUps =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const followUps =
          await this.dashboardService
            .getTodayFollowUps(
              req.user.organizationId
            );

        return res.status(200).json({
          success: true,
          data: followUps,
        });
      }
    );

  getCounselorStats =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const counselors =
          await this.dashboardService
            .getCounselorStats(
              req.user.organizationId
            );

        return res.status(200).json({
          success: true,
          data: counselors,
        });
      }
    );

  getMonthlyTrends =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const trends =
          await this.dashboardService
            .getMonthlyTrends(
              req.user.organizationId
            );

        return res.status(200).json({
          success: true,
          data: trends,
        });
      }
    );
}
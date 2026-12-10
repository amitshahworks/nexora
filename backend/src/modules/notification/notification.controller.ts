/**
 * Handles notification endpoints for authenticated users.
 *
 * Notification APIs are organization-scoped and user-scoped. Users can only
 * access their own notifications inside their organization.
 */

import { Request, Response } from "express";

import {
  ApiResponse,
} from "../../utils/api-response";
import { getPagination } from "../../utils/pagination";
import { AppError } from "../../utils/app-error";
import { asyncHandler } from "../../utils/async-handler";
import { assertNotDemoAccount } from "../auth/demo-account.helper";

import { NotificationService } from "./notification.service";

export class NotificationController {
  private notificationService =
    new NotificationService();

  /**
   * Returns the authenticated user's organization context.
   */
  private getOrganizationId(
    req: Request
  ): string {
    if (!req.user.organizationId) {
      throw new AppError(
        "Organization context is required",
        403
      );
    }

    return req.user.organizationId;
  }

  getNotifications =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const organizationId =
          this.getOrganizationId(req);

        const { page, limit } = getPagination({
          page: typeof req.query.page === "string" ? req.query.page : undefined,
          limit: typeof req.query.limit === "string" ? req.query.limit : "20",
        });

        const result =
          await this.notificationService
            .getNotifications(
              organizationId,
              req.user.userId,
              page,
              limit
            );

        return ApiResponse.success(
          res,
          result
        );
      }
    );

  markAsRead =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        assertNotDemoAccount(
          req.user.email,
          "Notification changes are disabled for the public demo account"
        );

        const organizationId =
          this.getOrganizationId(req);

        const notification =
          await this.notificationService
            .markAsRead(
              organizationId,
              req.user.userId,
              req.params.id as string
            );

        return ApiResponse.success(
          res,
          notification
        );
      }
    );

  markAllAsRead =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        assertNotDemoAccount(
          req.user.email,
          "Notification changes are disabled for the public demo account"
        );

        const organizationId =
          this.getOrganizationId(req);

        const result =
          await this.notificationService
            .markAllAsRead(
              organizationId,
              req.user.userId
            );

        return ApiResponse.success(
          res,
          result
        );
      }
    );
}
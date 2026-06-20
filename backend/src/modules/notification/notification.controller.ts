import {
  Request,
  Response,
} from "express";

import { asyncHandler }
  from "../../utils/async-handler";

import { NotificationService }
  from "./notification.service";

export class NotificationController {

  private notificationService =
    new NotificationService();

  getNotifications =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const page =
          Number(req.query.page) || 1;

        const limit =
          Number(req.query.limit) || 20;

        const result =
          await this.notificationService
            .getNotifications(
              req.user.organizationId,
              req.user.userId,
              page,
              limit
            );

        return res.status(200).json({
          success: true,
          data: result,
        });
      }
    );

  markAsRead =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const notification =
          await this.notificationService
            .markAsRead(
              req.user.organizationId,
              req.user.userId,
              req.params.id as string
            );

        return res.status(200).json({
          success: true,
          data: notification,
        });
      }
    );

  markAllAsRead =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const result =
          await this.notificationService
            .markAllAsRead(
              req.user.organizationId,
              req.user.userId
            );

        return res.status(200).json({
          success: true,
          data: result,
        });
      }
    );
}
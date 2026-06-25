import {
  Request,
  Response,
} from "express";

import { FollowUpStatus } from "@prisma/client";

import { asyncHandler }
  from "../../utils/async-handler";

import { FollowUpService }
  from "./followup.service";

export class FollowUpController {

  private followUpService =
    new FollowUpService();

  createFollowUp =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const followUp =
          await this.followUpService
            .createFollowUp(
              req.user.organizationId,
              req.params.id as string,
              req.user.userId,
              req.body
            );

        return res.status(201).json({
          success: true,
          data: followUp,
        });
      }
    );

  getLeadFollowUps =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const followUps =
          await this.followUpService
            .getLeadFollowUps(
              req.user.organizationId,
              req.params.id as string
            );

        return res.status(200).json({
          success: true,
          data: followUps,
        });
      }
    );

  updateFollowUpStatus =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const followUp =
          await this.followUpService
            .updateFollowUpStatus(
              req.user.organizationId,
              req.params.id as string,
              req.body.status as FollowUpStatus
            );

        return res.status(200).json({
          success: true,
          data: followUp,
        });
      }
    );

    getAllFollowUps =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const followUps =
          await this.followUpService
            .getAllFollowUps(
              req.user.organizationId
            );

        return res.status(200).json({
          success: true,
          data: followUps,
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
          await this.followUpService
            .getTodayFollowUps(
              req.user.organizationId
            );

        return res.status(200).json({
          success: true,
          data: followUps,
        });
      }
    );

  getUpcomingFollowUps =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const followUps =
          await this.followUpService
            .getUpcomingFollowUps(
              req.user.organizationId
            );

        return res.status(200).json({
          success: true,
          data: followUps,
        });
      }
    );

  getOverdueFollowUps =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const followUps =
          await this.followUpService
            .getOverdueFollowUps(
              req.user.organizationId
            );

        return res.status(200).json({
          success: true,
          data: followUps,
        });
      }
    );

  deleteFollowUp =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const result =
          await this.followUpService
            .deleteFollowUp(
              req.user.organizationId,
              req.params.id as string
            );

        return res.status(200).json({
          success: true,
          data: result,
        });
      }
    );

  markCompleted =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const followUp =
          await this.followUpService
            .markCompleted(
              req.user.organizationId,
              req.params.id as string
            );

        return res.status(200).json({
          success: true,
          data: followUp,
        });
      }
    );
}
import {
  Request,
  Response,
} from "express";

import {
  ApiResponse,
} from "../../utils/api-response";

import {
  AppError,
} from "../../utils/app-error";

import {
  asyncHandler,
} from "../../utils/async-handler";

import {
  CommunicationService,
} from "./communication.service";

export class CommunicationController {
  private communicationService =
    new CommunicationService();

  private getOrganizationId(
    req: Request
  ) {
    if (
      !req.user.organizationId
    ) {
      throw new AppError(
        "Organization context is required",
        403
      );
    }

    return req.user.organizationId;
  }

  sendWhatsAppMessage =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const organizationId =
          this.getOrganizationId(
            req
          );

        const result =
          await this
            .communicationService
            .sendWhatsAppMessage({
              organizationId,

              leadId:
                req.body.leadId,

              userId:
                req.user.userId,

              content:
                req.body.content,
            });

        return ApiResponse.success(
          res,
          result,
          200
        );
      }
    );

  initiateVoiceCall =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const organizationId =
          this.getOrganizationId(
            req
          );

        const result =
          await this
            .communicationService
            .initiateVoiceCall({
              organizationId,

              leadId:
                req.body.leadId,

              userId:
                req.user.userId,

              purpose:
                req.body.purpose,
            });

        return ApiResponse.success(
          res,
          result,
          200
        );
      }
    );

    /**
 * Returns the tenant-isolated communication history for a lead.
 */
getLeadCommunicationLogs =
  asyncHandler(
    async (
      req: Request<{
        leadId: string;
      }>,
      res: Response
    ) => {
      const organizationId =
        this.getOrganizationId(
          req
        );

      const logs =
        await this
          .communicationService
          .getLeadCommunicationLogs(
            organizationId,
            req.params.leadId
          );

      return ApiResponse.success(
        res,
        logs
      );
    }
  );
}
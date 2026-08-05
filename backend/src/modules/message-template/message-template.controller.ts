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
  MessageTemplateService,
} from "./message-template.service";

export class MessageTemplateController {
  private messageTemplateService =
    new MessageTemplateService();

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

  getTemplates =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const organizationId =
          this.getOrganizationId(
            req
          );

        const templates =
          await this
            .messageTemplateService
            .getTemplates(
              organizationId
            );

        return ApiResponse.success(
          res,
          templates
        );
      }
    );

  getTemplateById =
    asyncHandler(
      async (
        req: Request<{
          id: string;
        }>,
        res: Response
      ) => {
        const organizationId =
          this.getOrganizationId(
            req
          );

        const template =
          await this
            .messageTemplateService
            .getTemplateById(
              organizationId,
              req.params.id
            );

        return ApiResponse.success(
          res,
          template
        );
      }
    );

  createTemplate =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const organizationId =
          this.getOrganizationId(
            req
          );

        const template =
          await this
            .messageTemplateService
            .createTemplate({
              organizationId,

              createdById:
                req.user.userId,

              name:
                req.body.name,

              category:
                req.body.category,

              channel:
                req.body.channel,

              content:
                req.body.content,
            });

        return ApiResponse.success(
          res,
          template,
          201
        );
      }
    );

  updateTemplate =
    asyncHandler(
      async (
        req: Request<{
          id: string;
        }>,
        res: Response
      ) => {
        const organizationId =
          this.getOrganizationId(
            req
          );

        const template =
          await this
            .messageTemplateService
            .updateTemplate({
              organizationId,

              templateId:
                req.params.id,

              name:
                req.body.name,

              category:
                req.body.category,

              channel:
                req.body.channel,

              content:
                req.body.content,

              isActive:
                req.body.isActive,
            });

        return ApiResponse.success(
          res,
          template
        );
      }
    );

  deleteTemplate =
    asyncHandler(
      async (
        req: Request<{
          id: string;
        }>,
        res: Response
      ) => {
        const organizationId =
          this.getOrganizationId(
            req
          );

        const result =
          await this
            .messageTemplateService
            .deleteTemplate(
              organizationId,
              req.params.id
            );

        return ApiResponse.success(
          res,
          result
        );
      }
    );
}
import { Request, Response } from "express";
import { ApiResponse } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import { asyncHandler } from "../../utils/async-handler";
import { AutomationService } from "./automation.service";

export class AutomationController {
  private automationService = new AutomationService();

  private getOrganizationId(req: Request): string {
    if (!req.user.organizationId) {
      throw new AppError("Organization context is required", 403);
    }
    return req.user.organizationId;
  }

  getRules = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);
    const rules = await this.automationService.getRules(organizationId, {
      trigger:
        typeof req.query.trigger === "string" ? req.query.trigger : undefined,
      isActive:
        typeof req.query.isActive === "string" ? req.query.isActive : undefined,
    });
    return ApiResponse.success(res, rules);
  });

  createRule = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);
    const rule = await this.automationService.createRule(
      organizationId,
      req.user.userId,
      req.body
    );
    return ApiResponse.success(res, rule, 201);
  });

  updateRule = asyncHandler(
    async (req: Request<{ id: string }>, res: Response) => {
      const organizationId = this.getOrganizationId(req);
      const rule = await this.automationService.updateRule(
        organizationId,
        req.params.id,
        req.body
      );
      return ApiResponse.success(res, rule);
    }
  );

  deleteRule = asyncHandler(
    async (req: Request<{ id: string }>, res: Response) => {
      const organizationId = this.getOrganizationId(req);
      const result = await this.automationService.deleteRule(
        organizationId,
        req.params.id
      );
      return ApiResponse.success(res, result);
    }
  );

  seedDefaults = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);
    const result = await this.automationService.seedDefaultRules(
      organizationId,
      req.user.userId
    );
    return ApiResponse.success(res, result);
  });

  getExecutions = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);
    const result = await this.automationService.getExecutions(organizationId, {
      page: typeof req.query.page === "string" ? req.query.page : undefined,
      limit: typeof req.query.limit === "string" ? req.query.limit : undefined,
      status: typeof req.query.status === "string" ? req.query.status : undefined,
      trigger:
        typeof req.query.trigger === "string" ? req.query.trigger : undefined,
      ruleId: typeof req.query.ruleId === "string" ? req.query.ruleId : undefined,
    });
    return ApiResponse.success(res, result);
  });
}

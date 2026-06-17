import { Request, Response } from "express";

import { asyncHandler } from "../../utils/async-handler";
import { ApiResponse } from "../../utils/api-response";

import { LeadService } from "./lead.service";

export class LeadController {

  private leadService =
    new LeadService();

  createLead = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const lead =
        await this.leadService.createLead(
          req.user.organizationId,
          req.body
        );

      return ApiResponse.success(
        res,
        lead,
        201
      );
    }
  );

  getLeads = asyncHandler(
    async (
        req: Request,
        res: Response
    ) => {

        const result =
        await this.leadService.getLeads(
            req.user.organizationId,
            req.query
        );

        return res.status(200).json({
        success: true,
        data: result,
        });
    }
    );
}
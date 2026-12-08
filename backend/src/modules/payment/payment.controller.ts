import { Request, Response } from "express";
import { ApiResponse } from "../../utils/api-response";
import { asyncHandler } from "../../utils/async-handler";
import { AppError } from "../../utils/app-error";
import type { LeadAccessContext } from "../lead/lead.helper";
import { PaymentService } from "./payment.service";

export class PaymentController {
  private paymentService = new PaymentService();

  private getAccessContext(req: Request): LeadAccessContext {
    if (!req.user?.organizationId || !req.user.userId) {
      throw new AppError("Organization access required", 403);
    }

    return {
      organizationId: req.user.organizationId,
      userId: req.user.userId,
      role: req.user.role,
    };
  }

  getLeadPayments = asyncHandler(
    async (req: Request<{ id: string }>, res: Response) => {
      const context = this.getAccessContext(req);
      const result = await this.paymentService.getLeadPayments(
        context,
        req.params.id
      );
      return ApiResponse.success(res, result);
    }
  );

  createLeadPayment = asyncHandler(
    async (req: Request<{ id: string }>, res: Response) => {
      const context = this.getAccessContext(req);
      const payment = await this.paymentService.createLeadPayment(
        context,
        req.params.id,
        req.body
      );
      return ApiResponse.success(res, payment, 201);
    }
  );

  updateLeadPayment = asyncHandler(
    async (
      req: Request<{ id: string; paymentId: string }>,
      res: Response
    ) => {
      const context = this.getAccessContext(req);
      const payment = await this.paymentService.updateLeadPayment(
        context,
        req.params.id,
        req.params.paymentId,
        req.body
      );
      return ApiResponse.success(res, payment);
    }
  );
}

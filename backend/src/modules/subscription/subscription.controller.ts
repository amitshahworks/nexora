import { Request, Response } from "express";
import { asyncHandler } from "../../utils/async-handler";
import { AppError } from "../../utils/app-error";
import { subscriptionService } from "./subscription.service";
import {
  createCheckoutOrderSchema,
  verifyCheckoutPaymentSchema,
} from "./subscription.validation";

export class SubscriptionController {
  getPublicPlans = asyncHandler(async (_req: Request, res: Response) => {
    const data = subscriptionService.getPublicPlans();
    res.status(200).json({
      success: true,
      data,
    });
  });

  getCurrentSubscription = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      throw new AppError(
        "Super Admin accounts are not tied to an organization subscription",
        400,
        "ORGANIZATION_REQUIRED"
      );
    }

    const summary =
      await subscriptionService.getOrganizationSubscriptionSummary(organizationId);

    res.status(200).json({
      success: true,
      data: summary,
    });
  });

  getNotifications = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    const summary =
      await subscriptionService.getOrganizationSubscriptionSummary(organizationId);

    res.status(200).json({
      success: true,
      data: summary.notifications,
    });
  });

  createCheckoutOrder = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = req.user?.organizationId;
    const userId = req.user?.userId;
    if (!organizationId || !userId) {
      throw new AppError("Organization membership is required", 403);
    }

    const parsed = createCheckoutOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid checkout payload",
        400
      );
    }

    const order = await subscriptionService.createCheckoutOrder(
      organizationId,
      userId,
      parsed.data.plan
    );

    res.status(201).json({
      success: true,
      message: "Subscription checkout order created",
      data: order,
    });
  });

  verifyCheckoutPayment = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = req.user?.organizationId;
    const userId = req.user?.userId;
    if (!organizationId || !userId) {
      throw new AppError("Organization membership is required", 403);
    }

    const parsed = verifyCheckoutPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid payment verification payload",
        400
      );
    }

    const summary = await subscriptionService.verifyCheckoutPayment(
      organizationId,
      userId,
      parsed.data
    );

    res.status(200).json({
      success: true,
      message: "Subscription activated successfully",
      data: summary,
    });
  });

  cancelSubscription = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = req.user?.organizationId;
    const userId = req.user?.userId;
    if (!organizationId || !userId) {
      throw new AppError("Organization membership is required", 403);
    }

    const immediate = req.body?.immediate === true;
    const summary = await subscriptionService.cancelSubscription(
      organizationId,
      userId,
      immediate
    );

    res.status(200).json({
      success: true,
      message: immediate
        ? "Organization downgraded to FREE plan"
        : "Subscription cancellation scheduled",
      data: summary,
    });
  });

  getPaymentHistory = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      throw new AppError("Organization membership is required", 403);
    }

    const payments = await subscriptionService.getPaymentHistory(organizationId);
    res.status(200).json({
      success: true,
      data: payments,
    });
  });

  razorpayWebhook = asyncHandler(async (req: Request, res: Response) => {
    const rawBody =
      (req as Request & { rawBody?: Buffer }).rawBody ||
      Buffer.from(JSON.stringify(req.body || {}), "utf8");
    const signature = req.header("x-razorpay-signature");
    const eventId = req.header("x-razorpay-event-id");

    const result = await subscriptionService.handleRazorpayWebhook(
      rawBody,
      signature,
      eventId
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  });
}

export const subscriptionController = new SubscriptionController();

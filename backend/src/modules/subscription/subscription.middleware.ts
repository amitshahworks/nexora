import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/app-error";
import { SubscriptionFeature } from "./subscription.constants";
import { subscriptionService } from "./subscription.service";

export function requireSubscriptionFeature(feature: SubscriptionFeature) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user?.organizationId;
      if (!organizationId) {
        return next(
          new AppError(
            "Organization membership is required to access this module",
            403,
            "ORGANIZATION_REQUIRED"
          )
        );
      }

      await subscriptionService.assertFeatureEnabled(organizationId, feature);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export async function requireCsvExportAllowed(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      return next(
        new AppError(
          "Organization membership is required to export leads",
          403,
          "ORGANIZATION_REQUIRED"
        )
      );
    }

    await subscriptionService.assertCsvExportAllowed(organizationId);
    return next();
  } catch (error) {
    return next(error);
  }
}

import { Request } from "express";

import { AppError } from "../utils/app-error";
import { asyncHandler } from "../utils/async-handler";
import { findAccessibleLeadOrThrow } from "../modules/lead/lead.helper";

/**
 * Checks lead ownership before downstream middleware (including Multer) can
 * perform a write. Resource services repeat the check before persistence.
 */
export const requireLeadParamAccess = (paramName: string) =>
  asyncHandler(async (req: Request, _res, next) => {
    if (!req.user.organizationId) {
      throw new AppError("Organization context is required", 403);
    }

    const leadId = req.params[paramName];
    if (typeof leadId !== "string" || !leadId) {
      throw new AppError("Lead not found", 404);
    }

    await findAccessibleLeadOrThrow(
      {
        organizationId: req.user.organizationId,
        userId: req.user.userId,
        role: req.user.role,
      },
      leadId
    );

    next();
  });

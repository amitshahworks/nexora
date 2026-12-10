

import {
  Request,
  Response,
  NextFunction,
} from "express";

import { Role } from "@prisma/client";
import { prisma } from "../config/prisma";
import { AppError } from "../utils/app-error";
import { verifyAccessToken } from "../utils/jwt";

export interface JwtPayload {
  userId: string;
  organizationId: string | null;
  role: Role;
  email?: string;
}

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const authHeader =
    req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: "Access token missing",
    });
  }

  const bearerToken = /^Bearer\s+(.+)$/i.exec(authHeader)?.[1];
  if (!bearerToken) {
    return res.status(401).json({
      success: false,
      message: "Invalid token",
    });
  }

  let claims: ReturnType<typeof verifyAccessToken>;
  try {
    claims = verifyAccessToken(bearerToken);
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid token",
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: {
        id: claims.userId,
      },
      select: {
        id: true,
        email: true,
        role: true,
        organizationId: true,
        isActive: true,
        organization: {
          select: {
            isActive: true,
          },
        },
      },
    });

    const claimsAreCurrent =
      user !== null &&
      user.isActive &&
      user.role === claims.role &&
      user.organizationId === claims.organizationId &&
      (user.role === Role.SUPER_ADMIN ||
        (user.organizationId !== null && user.organization?.isActive === true));

    if (!claimsAreCurrent || !user) {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
      });
    }

    req.user = {
      userId: user.id,
      organizationId: user.organizationId,
      role: user.role,
      ...(user.email ? { email: user.email } : {}),
    } satisfies JwtPayload;

    return next();
  } catch {
    return next(new AppError("Authentication service unavailable", 503));
  }
};

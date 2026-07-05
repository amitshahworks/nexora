

import jwt from "jsonwebtoken";
import {
  Request,
  Response,
  NextFunction,
} from "express";

import { Role } from "@prisma/client";
export interface JwtPayload {
  userId: string;
  organizationId: string | null;
  role: Role;
}

export const authMiddleware = (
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

  const token =
    authHeader.split(" ")[1];

    
  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET!
    );

    req.user = decoded as JwtPayload;

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid token",
    });
  }
};
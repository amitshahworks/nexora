import { Request, Response, NextFunction } from "express";

import { AppError } from "../utils/app-error";

export const errorMiddleware = (
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {

  if (error instanceof AppError) {
    return res.status(
      error.statusCode
    ).json({
      success: false,
      message: error.message,
      ...(error.code ? { code: error.code } : {}),
    });
  }

  console.error(error);

  return res.status(500).json({
    success: false,
    message: "Internal Server Error",
  });
};
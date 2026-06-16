import { Response } from "express";

export class ApiResponse {
  static success(
    res: Response,
    data: any,
    statusCode = 200
  ) {
    return res.status(statusCode).json({
      success: true,
      data,
    });
  }
}
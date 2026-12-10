import { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { asyncHandler } from "../../utils/async-handler";
import { ApiResponse } from "../../utils/api-response";

export class AuthController {
  private authService = new AuthService();

  register = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.register(req.body);
    return ApiResponse.success(res, result, 200);
  });

  requestRegistrationOtp = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.requestRegistrationOtp(req.body);
    return ApiResponse.success(res, result, 200);
  });

  verifyRegistrationOtp = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.verifyRegistrationOtp(req.body);
    return ApiResponse.success(res, result, 201);
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.login(req.body);
    return ApiResponse.success(res, result);
  });

  googleAuth = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.authenticateWithGoogle(req.body);
    return ApiResponse.success(res, result);
  });

  linkGoogle = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.linkGoogleAccount(
      req.body,
      req.user?.userId
    );
    return ApiResponse.success(res, result);
  });

  forgotPassword = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.requestPasswordReset(req.body);
    return ApiResponse.success(res, result);
  });

  verifyResetOtp = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.verifyPasswordResetOtp(req.body);
    return ApiResponse.success(res, result);
  });

  resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.resetPassword(req.body);
    return ApiResponse.success(res, result);
  });

  changePassword = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.changePassword(
      req.user.userId,
      req.body
    );
    return ApiResponse.success(res, result);
  });

  refreshToken = asyncHandler(async (req: Request, res: Response) => {
    const { refreshToken } = req.body;
    const result = await this.authService.refreshToken(refreshToken);
    return ApiResponse.success(res, result);
  });

  logout = asyncHandler(async (req: Request, res: Response) => {
    const refreshToken =
      typeof req.body?.refreshToken === "string" && req.body.refreshToken.trim()
        ? req.body.refreshToken.trim()
        : undefined;
    const result = await this.authService.logout(req.user.userId, refreshToken);
    return ApiResponse.success(res, result);
  });
}

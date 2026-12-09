import { Router } from "express";

import { AuthController } from "./auth.controller";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  googleAuthSchema,
  googleLinkSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  verifyRegistrationOtpSchema,
  verifyResetOtpSchema,
} from "./auth.validation";

import { validate } from "../../middlewares/validate.middleware";
import { authMiddleware } from "../../middlewares/auth.middleware";
import {
  authRateLimiter,
  otpRateLimiter,
} from "../../middlewares/rate-limit.middleware";

const router = Router();
const authController = new AuthController();

router.post(
  "/register",
  otpRateLimiter,
  validate(registerSchema),
  authController.register
);

router.post(
  "/register/request-otp",
  otpRateLimiter,
  validate(registerSchema),
  authController.requestRegistrationOtp
);

router.post(
  "/register/verify-otp",
  authRateLimiter,
  validate(verifyRegistrationOtpSchema),
  authController.verifyRegistrationOtp
);

router.post(
  "/login",
  authRateLimiter,
  validate(loginSchema),
  authController.login
);

router.post(
  "/google",
  authRateLimiter,
  validate(googleAuthSchema),
  authController.googleAuth
);

router.post(
  "/google/link",
  authRateLimiter,
  validate(googleLinkSchema),
  authController.linkGoogle
);

router.post(
  "/forgot-password",
  otpRateLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);

router.post(
  "/forgot-password/verify-otp",
  authRateLimiter,
  validate(verifyResetOtpSchema),
  authController.verifyResetOtp
);

router.post(
  "/reset-password",
  authRateLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword
);

router.post(
  "/change-password",
  authMiddleware,
  authRateLimiter,
  validate(changePasswordSchema),
  authController.changePassword
);

router.post(
  "/refresh",
  authRateLimiter,
  validate(refreshTokenSchema),
  authController.refreshToken
);

router.post("/logout", authMiddleware, authController.logout);

export default router;

import { Router } from "express";

import { AuthController } from "./auth.controller";
import { registerSchema, loginSchema, refreshTokenSchema } from "./auth.validation";

import { validate } from "../../middlewares/validate.middleware";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authRateLimiter } from "../../middlewares/rate-limit.middleware";

const router = Router();

const authController =
  new AuthController();

router.post(
  "/register",
  authRateLimiter,
  validate(registerSchema),
  authController.register
);

router.post(
  "/login",
  authRateLimiter,
  validate(loginSchema),
  authController.login
);

router.post(
  "/refresh",
  authRateLimiter,
  validate(refreshTokenSchema),
  authController.refreshToken
);

router.post(
  "/logout",
  authMiddleware,
  authController.logout
);

export default router;
import { Router } from "express";

import { AuthController } from "./auth.controller";
import { registerSchema, loginSchema, } from "./auth.validation";

import { validate } from "../../middlewares/validate.middleware";
import { authMiddleware } from "../../middlewares/auth.middleware";

const router = Router();

const authController =
  new AuthController();

router.post(
  "/register",
  validate(registerSchema),
  authController.register
);

router.post(
  "/login",
  validate(loginSchema),
  authController.login
);

router.post(
  "/refresh",
  authController.refreshToken
);

router.post(
  "/logout",
  authMiddleware,
  authController.logout
);

export default router;
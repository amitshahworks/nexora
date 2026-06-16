import { Router } from "express";
import { Role } from "@prisma/client";

import { UserController } from "./user.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";

import { validate } from "../../middlewares/validate.middleware";
import { createUserSchema } from "./user.validation";

const router = Router();

const userController =
  new UserController();

router.get(
  "/",
  authMiddleware,
  authorize(Role.ADMIN),
  userController.getUsers
);

router.get(
  "/me",
  authMiddleware,
  userController.getCurrentUser
);

router.post(
  "/",
  authMiddleware,
  authorize(Role.ADMIN),
  validate(createUserSchema),
  userController.createUser
);

export default router;
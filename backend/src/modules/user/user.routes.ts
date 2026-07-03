import { Router } from "express";
import { Role } from "@prisma/client";

import { UserController } from "./user.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";

import { validate } from "../../middlewares/validate.middleware";
import { createUserSchema, updateUserRoleSchema, updateUserStatusSchema } from "./user.validation";


const router = Router();

const userController =
  new UserController();

router.get(
  "/",
  authMiddleware,
  authorize(
    Role.SUPER_ADMIN,
    Role.ADMIN),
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
  authorize(
    Role.SUPER_ADMIN,
    Role.ADMIN),
  validate(createUserSchema),
  userController.createUser
);

router.patch(
  "/:id/role",
  authMiddleware,
  authorize(
    Role.SUPER_ADMIN,
    Role.ADMIN),
  validate(updateUserRoleSchema),
  userController.updateUserRole
);

router.patch(
  "/:id/status",
  authMiddleware,
  authorize(
    Role.SUPER_ADMIN,
    Role.ADMIN),
  validate(updateUserStatusSchema),
  userController.updateUserStatus
);

export default router;
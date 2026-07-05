import { Router } from "express";
import { Role } from "@prisma/client";

import { UserController } from "./user.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";

import { validate } from "../../middlewares/validate.middleware";
import { createUserSchema, updateUserRoleSchema, updateUserStatusSchema } from "./user.validation";


const router = Router();

const ADMIN_ROLES = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
];

const userController =
  new UserController();

router.get(
  "/",
  authMiddleware,
  authorize(...ADMIN_ROLES),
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
  authorize(...ADMIN_ROLES),
  validate(createUserSchema),
  userController.createUser
);

router.patch(
  "/:id/role",
  authMiddleware,
  authorize(...ADMIN_ROLES),
  validate(updateUserRoleSchema),
  userController.updateUserRole
);

router.patch(
  "/:id/status",
  authMiddleware,
  authorize(...ADMIN_ROLES),
  validate(updateUserStatusSchema),
  userController.updateUserStatus
);

export default router;
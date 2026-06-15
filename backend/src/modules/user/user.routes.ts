import { Router } from "express";
import { Role } from "@prisma/client";

import { UserController }
  from "./user.controller";

import { authMiddleware }
  from "../../middlewares/auth.middleware";

import { authorize }
  from "../../middlewares/authorize.middleware";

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

export default router;
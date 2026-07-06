"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const user_controller_1 = require("./user.controller");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const authorize_middleware_1 = require("../../middlewares/authorize.middleware");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const user_validation_1 = require("./user.validation");
const router = (0, express_1.Router)();
const ADMIN_ROLES = [
    client_1.Role.SUPER_ADMIN,
    client_1.Role.ADMIN,
];
const userController = new user_controller_1.UserController();
router.get("/", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ADMIN_ROLES), userController.getUsers);
router.get("/me", auth_middleware_1.authMiddleware, userController.getCurrentUser);
router.post("/", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ADMIN_ROLES), (0, validate_middleware_1.validate)(user_validation_1.createUserSchema), userController.createUser);
router.patch("/:id/role", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ADMIN_ROLES), (0, validate_middleware_1.validate)(user_validation_1.updateUserRoleSchema), userController.updateUserRole);
router.patch("/:id/status", auth_middleware_1.authMiddleware, (0, authorize_middleware_1.authorize)(...ADMIN_ROLES), (0, validate_middleware_1.validate)(user_validation_1.updateUserStatusSchema), userController.updateUserStatus);
exports.default = router;
//# sourceMappingURL=user.routes.js.map
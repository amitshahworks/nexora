"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("./auth.controller");
const auth_validation_1 = require("./auth.validation");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
const authController = new auth_controller_1.AuthController();
router.post("/register", (0, validate_middleware_1.validate)(auth_validation_1.registerSchema), authController.register);
router.post("/login", (0, validate_middleware_1.validate)(auth_validation_1.loginSchema), authController.login);
router.post("/refresh", authController.refreshToken);
router.post("/logout", auth_middleware_1.authMiddleware, authController.logout);
exports.default = router;
//# sourceMappingURL=auth.routes.js.map
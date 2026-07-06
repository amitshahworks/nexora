"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const auth_service_1 = require("./auth.service");
const async_handler_1 = require("../../utils/async-handler");
const api_response_1 = require("../../utils/api-response");
class AuthController {
    constructor() {
        this.authService = new auth_service_1.AuthService();
        //register
        this.register = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const result = await this.authService.register(req.body);
            return api_response_1.ApiResponse.success(res, result, 201);
        });
        //login
        this.login = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const result = await this.authService.login(req.body);
            return api_response_1.ApiResponse.success(res, result);
        });
        //refresh token
        this.refreshToken = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const { refreshToken } = req.body;
            const result = await this.authService.refreshToken(refreshToken);
            return api_response_1.ApiResponse.success(res, result);
        });
        //logout 
        this.logout = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const result = await this.authService.logout(req.user.userId);
            return api_response_1.ApiResponse.success(res, result);
        });
    }
}
exports.AuthController = AuthController;
//# sourceMappingURL=auth.controller.js.map
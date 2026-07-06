"use strict";
/**
 * Handles HTTP requests for user management.
 *
 * Controllers stay intentionally thin: request validation is handled by route
 * middleware, authorization is handled by auth/RBAC middleware, and business
 * rules are enforced inside UserService.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserController = void 0;
const api_response_1 = require("../../utils/api-response");
const async_handler_1 = require("../../utils/async-handler");
const user_service_1 = require("./user.service");
class UserController {
    constructor() {
        this.userService = new user_service_1.UserService();
        /**
         * Returns users visible to the authenticated user.
         *
         * The service applies tenant isolation and role-based filtering, so the
         * controller only forwards authenticated user context and query parameters.
         */
        this.getUsers = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const users = await this.userService.getUsers(req.user.organizationId, req.user.role, req.query);
            return api_response_1.ApiResponse.success(res, users);
        });
        /**
         * Returns the authenticated user's profile.
         *
         * Sensitive fields such as password and refresh token are excluded by the
         * service layer.
         */
        this.getCurrentUser = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const user = await this.userService.getCurrentUser(req.user.userId);
            return api_response_1.ApiResponse.success(res, user);
        });
        /**
         * Creates a new organization-level user.
         *
         * This endpoint is intended for Organization Admins. Super Admin user
         * creation for a specific organization should be handled through the
         * Organization Module where the target organization is explicit.
         */
        this.createUser = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const user = await this.userService.createUser(req.user.role, req.user.organizationId, req.body);
            return api_response_1.ApiResponse.success(res, user, 201);
        });
        /**
         * Updates a user's role.
         *
         * The service verifies tenant ownership, prevents self-role changes, and
         * enforces role assignment rules before updating the record.
         */
        this.updateUserRole = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const user = await this.userService.updateUserRole(req.user.userId, req.user.role, req.params.id, req.user.organizationId, req.body);
            return api_response_1.ApiResponse.success(res, user);
        });
        /**
              * Updates a user's active status.
              *
              * The service verifies tenant ownership and prevents users from disabling
              * their own account.
              */
        this.updateUserStatus = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const user = await this.userService.updateUserStatus(req.user.userId, req.user.role, req.params.id, req.user.organizationId, req.body);
            return api_response_1.ApiResponse.success(res, user);
        });
    }
}
exports.UserController = UserController;
//# sourceMappingURL=user.controller.js.map
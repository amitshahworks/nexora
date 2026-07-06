"use strict";
/**
 * Handles notification endpoints for authenticated users.
 *
 * Notification APIs are organization-scoped and user-scoped. Users can only
 * access their own notifications inside their organization.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationController = void 0;
const api_response_1 = require("../../utils/api-response");
const app_error_1 = require("../../utils/app-error");
const async_handler_1 = require("../../utils/async-handler");
const notification_service_1 = require("./notification.service");
class NotificationController {
    constructor() {
        this.notificationService = new notification_service_1.NotificationService();
        this.getNotifications = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const page = Number(req.query.page) || 1;
            const limit = Number(req.query.limit) || 20;
            const result = await this.notificationService
                .getNotifications(organizationId, req.user.userId, page, limit);
            return api_response_1.ApiResponse.success(res, result);
        });
        this.markAsRead = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const notification = await this.notificationService
                .markAsRead(organizationId, req.user.userId, req.params.id);
            return api_response_1.ApiResponse.success(res, notification);
        });
        this.markAllAsRead = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const result = await this.notificationService
                .markAllAsRead(organizationId, req.user.userId);
            return api_response_1.ApiResponse.success(res, result);
        });
    }
    /**
     * Returns the authenticated user's organization context.
     */
    getOrganizationId(req) {
        if (!req.user.organizationId) {
            throw new app_error_1.AppError("Organization context is required", 403);
        }
        return req.user.organizationId;
    }
}
exports.NotificationController = NotificationController;
//# sourceMappingURL=notification.controller.js.map
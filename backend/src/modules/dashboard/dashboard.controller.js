"use strict";
/**
 * Handles organization dashboard HTTP requests.
 *
 * Dashboard endpoints are organization-scoped. The controller validates that
 * the authenticated user has an organization context before delegating to the
 * service layer, where all dashboard queries remain tenant-isolated.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DashboardController = void 0;
const api_response_1 = require("../../utils/api-response");
const app_error_1 = require("../../utils/app-error");
const async_handler_1 = require("../../utils/async-handler");
const dashboard_service_1 = require("./dashboard.service");
class DashboardController {
    constructor() {
        this.dashboardService = new dashboard_service_1.DashboardService();
        this.getStats = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const stats = await this.dashboardService.getStats(organizationId);
            return api_response_1.ApiResponse.success(res, stats);
        });
        this.getSources = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const sources = await this.dashboardService.getSources(organizationId);
            return api_response_1.ApiResponse.success(res, sources);
        });
        this.getPipeline = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const pipeline = await this.dashboardService.getPipeline(organizationId);
            return api_response_1.ApiResponse.success(res, pipeline);
        });
        this.getRecentActivities = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const activities = await this.dashboardService.getRecentActivities(organizationId);
            return api_response_1.ApiResponse.success(res, activities);
        });
        this.getTodayFollowUps = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUps = await this.dashboardService.getTodayFollowUps(organizationId);
            return api_response_1.ApiResponse.success(res, followUps);
        });
        this.getOverdueFollowUps = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUps = await this.dashboardService.getOverdueFollowUps(organizationId);
            return api_response_1.ApiResponse.success(res, followUps);
        });
        this.getCounselorStats = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const counselors = await this.dashboardService.getCounselorStats(organizationId);
            return api_response_1.ApiResponse.success(res, counselors);
        });
        this.getMonthlyTrends = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const trends = await this.dashboardService.getMonthlyTrends(organizationId);
            return api_response_1.ApiResponse.success(res, trends);
        });
    }
    /**
     * Ensures dashboard requests are executed only within an organization.
     *
     * Super Admin users do not belong to an organization and should use the
     * future Platform Dashboard instead of organization dashboard endpoints.
     */
    getOrganizationId(req) {
        if (!req.user.organizationId) {
            throw new app_error_1.AppError("Organization context is required", 403);
        }
        return req.user.organizationId;
    }
}
exports.DashboardController = DashboardController;
//# sourceMappingURL=dashboard.controller.js.map
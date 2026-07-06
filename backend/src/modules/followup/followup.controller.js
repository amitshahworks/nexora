"use strict";
/**
 * Handles HTTP requests for CRM follow-up operations.
 *
 * Follow-ups are organization-scoped CRM tasks. The controller validates
 * organization context before forwarding requests to the service layer.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.FollowUpController = void 0;
const api_response_1 = require("../../utils/api-response");
const app_error_1 = require("../../utils/app-error");
const async_handler_1 = require("../../utils/async-handler");
const followup_service_1 = require("./followup.service");
class FollowUpController {
    constructor() {
        this.followUpService = new followup_service_1.FollowUpService();
        this.createFollowUp = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUp = await this.followUpService.createFollowUp(organizationId, req.params.id, req.user.userId, req.body);
            return api_response_1.ApiResponse.success(res, followUp, 201);
        });
        this.getLeadFollowUps = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUps = await this.followUpService.getLeadFollowUps(organizationId, req.params.id);
            return api_response_1.ApiResponse.success(res, followUps);
        });
        this.updateFollowUpStatus = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUp = await this.followUpService.updateFollowUpStatus(organizationId, req.params.id, req.body.status);
            return api_response_1.ApiResponse.success(res, followUp);
        });
        this.getAllFollowUps = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUps = await this.followUpService.getAllFollowUps(organizationId);
            return api_response_1.ApiResponse.success(res, followUps);
        });
        this.getTodayFollowUps = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUps = await this.followUpService.getTodayFollowUps(organizationId);
            return api_response_1.ApiResponse.success(res, followUps);
        });
        this.getUpcomingFollowUps = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUps = await this.followUpService.getUpcomingFollowUps(organizationId);
            return api_response_1.ApiResponse.success(res, followUps);
        });
        this.getOverdueFollowUps = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUps = await this.followUpService.getOverdueFollowUps(organizationId);
            return api_response_1.ApiResponse.success(res, followUps);
        });
        this.deleteFollowUp = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const result = await this.followUpService.deleteFollowUp(organizationId, req.params.id);
            return api_response_1.ApiResponse.success(res, result);
        });
        this.markCompleted = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const followUp = await this.followUpService.markCompleted(organizationId, req.params.id);
            return api_response_1.ApiResponse.success(res, followUp);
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
exports.FollowUpController = FollowUpController;
//# sourceMappingURL=followup.controller.js.map
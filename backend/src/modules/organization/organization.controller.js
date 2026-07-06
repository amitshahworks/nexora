"use strict";
/**
 * Handles HTTP requests for platform-level organization management.
 *
 * Organization controllers remain thin and delegate all business rules to
 * OrganizationService. Routes are restricted to Super Admin users, while this
 * layer handles request-to-service orchestration and response formatting.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrganizationController = void 0;
const api_response_1 = require("../../utils/api-response");
const async_handler_1 = require("../../utils/async-handler");
const organization_service_1 = require("./organization.service");
class OrganizationController {
    constructor() {
        this.organizationService = new organization_service_1.OrganizationService();
        /**
         * Returns a paginated list of organizations for the platform dashboard.
         */
        this.getOrganizations = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizations = await this.organizationService.getOrganizations(req.query);
            return api_response_1.ApiResponse.success(res, organizations);
        });
        /**
         * Returns detailed information for a single organization.
         */
        this.getOrganizationById = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = req.params.id;
            const organization = await this.organizationService.getOrganizationById(organizationId);
            return api_response_1.ApiResponse.success(res, organization);
        });
        /**
         * Creates a new organization and its first Admin user.
         */
        this.createOrganization = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organization = await this.organizationService.createOrganization(req.body);
            return api_response_1.ApiResponse.success(res, organization, 201);
        });
        /**
         * Updates platform-managed organization fields.
         */
        this.updateOrganization = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = req.params.id;
            const organization = await this.organizationService.updateOrganization(organizationId, req.body);
            return api_response_1.ApiResponse.success(res, organization);
        });
        /**
         * Activates or suspends an organization.
         */
        this.updateOrganizationStatus = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = req.params.id;
            const organization = await this.organizationService.updateOrganizationStatus(organizationId, req.body);
            return api_response_1.ApiResponse.success(res, organization);
        });
    }
}
exports.OrganizationController = OrganizationController;
//# sourceMappingURL=organization.controller.js.map
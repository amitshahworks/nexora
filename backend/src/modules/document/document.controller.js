"use strict";
/**
 * Handles HTTP requests for lead document operations.
 *
 * Document APIs are organization-scoped because uploaded files belong to a
 * tenant's CRM data. The controller validates organization context before
 * delegating to the service layer.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentController = void 0;
const api_response_1 = require("../../utils/api-response");
const app_error_1 = require("../../utils/app-error");
const async_handler_1 = require("../../utils/async-handler");
const document_service_1 = require("./document.service");
class DocumentController {
    constructor() {
        this.documentService = new document_service_1.DocumentService();
        this.uploadDocument = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const document = await this.documentService.uploadDocument(organizationId, req.params.id, req.file);
            return api_response_1.ApiResponse.success(res, document, 201);
        });
        this.getLeadDocuments = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const documents = await this.documentService.getLeadDocuments(organizationId, req.params.id);
            return api_response_1.ApiResponse.success(res, documents);
        });
        this.deleteDocument = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const result = await this.documentService.deleteDocument(organizationId, req.params.documentId);
            return api_response_1.ApiResponse.success(res, result);
        });
    }
    /**
     * Returns the authenticated user's organization context.
     *
     * Super Admin users do not belong to an organization and should not access
     * tenant document endpoints directly.
     */
    getOrganizationId(req) {
        if (!req.user.organizationId) {
            throw new app_error_1.AppError("Organization context is required", 403);
        }
        return req.user.organizationId;
    }
}
exports.DocumentController = DocumentController;
//# sourceMappingURL=document.controller.js.map
"use strict";
/**
 * Handles HTTP requests for CRM lead operations.
 *
 * The controller keeps request handling thin. Tenant context, RBAC decisions,
 * ownership checks, activity logging, and notifications are handled by the
 * service layer and route middleware.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeadController = void 0;
const csv_parser_1 = __importDefault(require("csv-parser"));
const json2csv_1 = require("json2csv");
const stream_1 = require("stream");
const api_response_1 = require("../../utils/api-response");
const app_error_1 = require("../../utils/app-error");
const async_handler_1 = require("../../utils/async-handler");
const lead_service_1 = require("./lead.service");
class LeadController {
    constructor() {
        this.leadService = new lead_service_1.LeadService();
        this.createLead = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const lead = await this.leadService.createLead(organizationId, req.user.userId, req.body);
            return api_response_1.ApiResponse.success(res, lead, 201);
        });
        this.getLeads = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const result = await this.leadService.getLeads(organizationId, req.user.userId, req.user.role, req.query);
            return api_response_1.ApiResponse.success(res, result);
        });
        this.getLeadById = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const lead = await this.leadService.getLeadById(organizationId, req.user.userId, req.user.role, req.params.id);
            return api_response_1.ApiResponse.success(res, lead);
        });
        this.updateLead = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const lead = await this.leadService.updateLead(organizationId, req.user.userId, req.user.role, req.params.id, req.body);
            return api_response_1.ApiResponse.success(res, lead);
        });
        this.deleteLead = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const result = await this.leadService.deleteLead(organizationId, req.params.id);
            return api_response_1.ApiResponse.success(res, result);
        });
        this.assignLead = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const lead = await this.leadService.assignLead(organizationId, req.user.userId, req.params.id, req.body);
            return api_response_1.ApiResponse.success(res, lead);
        });
        this.updateLeadStatus = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const lead = await this.leadService.updateLeadStatus(organizationId, req.user.userId, req.user.role, req.params.id, req.body);
            return api_response_1.ApiResponse.success(res, lead);
        });
        this.updateLeadStage = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const lead = await this.leadService.updateLeadStage(organizationId, req.user.userId, req.user.role, req.params.id, req.body);
            return api_response_1.ApiResponse.success(res, lead);
        });
        this.getLeadActivities = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const activities = await this.leadService.getLeadActivities(organizationId, req.user.userId, req.user.role, req.params.id);
            return api_response_1.ApiResponse.success(res, activities);
        });
        this.createLeadNote = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const note = await this.leadService.createLeadNote(organizationId, req.user.userId, req.user.role, req.params.id, req.body.note);
            return api_response_1.ApiResponse.success(res, note, 201);
        });
        this.getLeadNotes = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const notes = await this.leadService.getLeadNotes(organizationId, req.user.userId, req.user.role, req.params.id);
            return api_response_1.ApiResponse.success(res, notes);
        });
        this.importLeads = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            if (!req.file) {
                throw new app_error_1.AppError("CSV file is required", 400);
            }
            const rows = [];
            const stream = stream_1.Readable.from(req.file.buffer);
            await new Promise((resolve, reject) => {
                stream
                    .pipe((0, csv_parser_1.default)())
                    .on("data", (data) => {
                    rows.push(data);
                })
                    .on("end", resolve)
                    .on("error", reject);
            });
            const result = await this.leadService.importLeads(organizationId, rows);
            return api_response_1.ApiResponse.success(res, result);
        });
        this.exportLeads = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const leads = await this.leadService.exportLeads(organizationId);
            const parser = new json2csv_1.Parser();
            const csv = parser.parse(leads);
            res.header("Content-Type", "text/csv");
            res.attachment("leads.csv");
            return res.send(csv);
        });
        this.getPipeline = (0, async_handler_1.asyncHandler)(async (req, res) => {
            const organizationId = this.getOrganizationId(req);
            const pipeline = await this.leadService.getPipeline(organizationId);
            return api_response_1.ApiResponse.success(res, pipeline);
        });
    }
    /**
     * Returns the authenticated user's organization context.
     *
     * Lead APIs are organization-scoped. Super Admin users should use platform
     * APIs instead of CRM tenant endpoints.
     */
    getOrganizationId(req) {
        if (!req.user.organizationId) {
            throw new app_error_1.AppError("Organization context is required", 403);
        }
        return req.user.organizationId;
    }
}
exports.LeadController = LeadController;
//# sourceMappingURL=lead.controller.js.map
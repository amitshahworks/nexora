/**
 * Handles HTTP requests for CRM lead operations.
 *
 * The controller keeps request handling thin. Tenant context, RBAC decisions,
 * ownership checks, activity logging, and notifications are handled by the
 * service layer and route middleware.
 */

import { Request, Response } from "express";
import csvParser from "csv-parser";
import { Parser } from "json2csv";
import { Readable } from "stream";

import { ApiResponse } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import { asyncHandler } from "../../utils/async-handler";

import { LeadService } from "./lead.service";

export class LeadController {
  private leadService = new LeadService();

  /**
   * Returns the authenticated user's organization context.
   *
   * Lead APIs are organization-scoped. Super Admin users should use platform
   * APIs instead of CRM tenant endpoints.
   */
  private getOrganizationId(req: Request): string {
    if (!req.user.organizationId) {
      throw new AppError("Organization context is required", 403);
    }

    return req.user.organizationId;
  }

  createLead = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const lead = await this.leadService.createLead(
      organizationId,
      req.user.userId,
      req.body
    );

    return ApiResponse.success(res, lead, 201);
  });

  getLeads = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const result = await this.leadService.getLeads(
      organizationId,
      req.user.userId,
      req.user.role,
      req.query
    );

    return ApiResponse.success(res, result);
  });

  getLeadById = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const lead = await this.leadService.getLeadById(
      organizationId,
      req.user.userId,
      req.user.role,
      req.params.id as string
    );

    return ApiResponse.success(res, lead);
  });

  updateLead = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const lead = await this.leadService.updateLead(
      organizationId,
      req.user.userId,
      req.user.role,
      req.params.id as string,
      req.body
    );

    return ApiResponse.success(res, lead);
  });

  deleteLead = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const result = await this.leadService.deleteLead(
      organizationId,
      req.params.id as string
    );

    return ApiResponse.success(res, result);
  });

  assignLead = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const lead = await this.leadService.assignLead(
      organizationId,
      req.user.userId,
      req.params.id as string,
      req.body
    );

    return ApiResponse.success(res, lead);
  });

  updateLeadStatus = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const lead = await this.leadService.updateLeadStatus(
      organizationId,
      req.user.userId,
      req.user.role,
      req.params.id as string,
      req.body
    );

    return ApiResponse.success(res, lead);
  });

  updateLeadStage = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const lead = await this.leadService.updateLeadStage(
      organizationId,
      req.user.userId,
      req.user.role,
      req.params.id as string,
      req.body
    );

    return ApiResponse.success(res, lead);
  });

  getLeadActivities = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const activities = await this.leadService.getLeadActivities(
      organizationId,
      req.user.userId,
      req.user.role,
      req.params.id as string
    );

    return ApiResponse.success(res, activities);
  });

  createLeadNote = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const note = await this.leadService.createLeadNote(
      organizationId,
      req.user.userId,
      req.user.role,
      req.params.id as string,
      req.body.note
    );

    return ApiResponse.success(res, note, 201);
  });

  getLeadNotes = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const notes = await this.leadService.getLeadNotes(
      organizationId,
      req.user.userId,
      req.user.role,
      req.params.id as string
    );

    return ApiResponse.success(res, notes);
  });

  importLeads = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    if (!req.file) {
      throw new AppError("CSV file is required", 400);
    }

    const rows: Array<Record<string, string>> = [];

    const stream = Readable.from(req.file.buffer);

    await new Promise<void>((resolve, reject) => {
      stream
        .pipe(csvParser())
        .on("data", (data) => {
          rows.push(data);
        })
        .on("end", resolve)
        .on("error", reject);
    });

    const result = await this.leadService.importLeads(
      organizationId,
      rows
    );

    return ApiResponse.success(res, result);
  });

  exportLeads = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const leads = await this.leadService.exportLeads(
      organizationId
    );

    const parser = new Parser();
    const csv = parser.parse(leads);

    res.header("Content-Type", "text/csv");
    res.attachment("leads.csv");

    return res.send(csv);
  });

  getPipeline = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const pipeline = await this.leadService.getPipeline(
      organizationId
    );

    return ApiResponse.success(res, pipeline);
  });
}
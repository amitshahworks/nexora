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
import { createDocumentDownloadUrl } from "../document/document-download-token";

function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  const text = value instanceof Date ? value.toISOString() : String(value);
  return /^[\t\r ]*[=+\-@]/.test(text) || /^[\t\r]/.test(text)
    ? `'${text}`
    : text;
}

export async function parseLeadCsv(
  buffer: Buffer
): Promise<Array<Record<string, string>>> {
  if (!Buffer.isBuffer(buffer)) {
    throw new AppError("CSV file could not be read", 400);
  }

  const rows: Array<Record<string, string>> = [];
  let headers: string[] = [];

  try {
    await new Promise<void>((resolve, reject) => {
      Readable.from([buffer])
        .pipe(csvParser({
          strict: true,
          mapHeaders: ({ header }) => header.replace(/^\uFEFF/, "").trim(),
        }))
        .on("headers", (parsedHeaders: string[]) => {
          headers = parsedHeaders;
        })
        .on("data", (data: Record<string, string>) => rows.push(data))
        .on("end", resolve)
        .on("error", reject);
    });
  } catch {
    throw new AppError("Malformed CSV input", 400);
  }

  if (!headers.includes("name") || !headers.includes("phone")) {
    throw new AppError("CSV must include name and phone columns", 400);
  }

  return rows;
}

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
      req.user.role,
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

    res.set("Cache-Control", "private, no-store");
    const documentsWithProtectedUrls = lead.documents.map((document) => ({
      ...document,
      fileUrl: createDocumentDownloadUrl(
        {
          organizationId,
          userId: req.user.userId,
          role: req.user.role,
        },
        document.id
      ),
    }));

    return ApiResponse.success(res, {
      ...lead,
      documents: documentsWithProtectedUrls,
    });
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
      req.user.userId,
      req.user.role,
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

    const rows = await parseLeadCsv(req.file.buffer);

    const result = await this.leadService.importLeads(
      organizationId,
      rows
    );

    return ApiResponse.success(res, result);
  });

  exportLeads = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const leads = await this.leadService.exportLeads(
      organizationId,
      req.user.role
    );

    const sanitizedLeads = leads.map((lead) => ({
      name: sanitizeCsvCell(lead.name),
      phone: sanitizeCsvCell(lead.phone),
      email: sanitizeCsvCell(lead.email),
      source: sanitizeCsvCell(lead.source),
      status: sanitizeCsvCell(lead.status),
      stage: sanitizeCsvCell(lead.stage),
      createdAt: sanitizeCsvCell(lead.createdAt),
    }));

    const parser = new Parser({
      fields: ["name", "phone", "email", "source", "status", "stage", "createdAt"],
    });
    const csv = parser.parse(sanitizedLeads);

    res.header("Content-Type", "text/csv; charset=utf-8");
    res.attachment("leads.csv");

    return res.send(csv);
  });

  getPipeline = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const pipeline = await this.leadService.getPipeline(
      organizationId,
      req.user.userId,
      req.user.role
    );

    return ApiResponse.success(res, pipeline);
  });
}

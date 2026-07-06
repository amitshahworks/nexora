/**
 * Handles HTTP requests for lead document operations.
 *
 * Document APIs are organization-scoped because uploaded files belong to a
 * tenant's CRM data. The controller validates organization context before
 * delegating to the service layer.
 */

import { Request, Response } from "express";

import { ApiResponse } from "../../utils/api-response";
import { AppError } from "../../utils/app-error";
import { asyncHandler } from "../../utils/async-handler";
import { DocumentService } from "./document.service";

export class DocumentController {
  private documentService = new DocumentService();

  /**
   * Returns the authenticated user's organization context.
   *
   * Super Admin users do not belong to an organization and should not access
   * tenant document endpoints directly.
   */
  private getOrganizationId(req: Request): string {
    if (!req.user.organizationId) {
      throw new AppError("Organization context is required", 403);
    }

    return req.user.organizationId;
  }

  uploadDocument = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const document = await this.documentService.uploadDocument(
      organizationId,
      req.params.id as string,
      req.file!
    );

    return ApiResponse.success(res, document, 201);
  });

  getLeadDocuments = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const documents = await this.documentService.getLeadDocuments(
      organizationId,
      req.params.id as string
    );

    return ApiResponse.success(res, documents);
  });

  deleteDocument = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);

    const result = await this.documentService.deleteDocument(
      organizationId,
      req.params.documentId as string
    );

    return ApiResponse.success(res, result);
  });
}
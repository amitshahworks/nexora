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
import { LeadAccessContext } from "../lead/lead.helper";
import {
  createDocumentDownloadUrl,
  verifyDocumentDownloadToken,
} from "./document-download-token";

export class DocumentController {
  private documentService = new DocumentService();

  /**
   * Returns the authenticated user's organization context.
   *
   * Super Admin users do not belong to an organization and should not access
   * tenant document endpoints directly.
   */
  private getAccessContext(req: Request): LeadAccessContext {
    if (!req.user.organizationId) {
      throw new AppError("Organization context is required", 403);
    }

    return {
      organizationId: req.user.organizationId,
      userId: req.user.userId,
      role: req.user.role,
    };
  }

  getDocuments = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    const page =
      typeof req.query.page === "string" ? req.query.page : undefined;
    const limit =
      typeof req.query.limit === "string" ? req.query.limit : undefined;

    const result = await this.documentService.getDocuments(context, {
      search,
      page,
      limit,
    });

    res.set("Cache-Control", "private, no-store");
    const documentsWithProtectedUrls = result.documents.map((document) => ({
      ...document,
      fileUrl: createDocumentDownloadUrl(context, document.id),
    }));

    return ApiResponse.success(res, {
      documents: documentsWithProtectedUrls,
      pagination: result.pagination,
    });
  });

  uploadDocument = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    if (!req.file) {
      throw new AppError("Document file is required", 400);
    }

    const document = await this.documentService.uploadDocument(
      context,
      req.params.id as string,
      req.file
    );

    res.set("Cache-Control", "private, no-store");
    return ApiResponse.success(res, {
      ...document,
      fileUrl: createDocumentDownloadUrl(context, document.id),
    }, 201);
  });

  getLeadDocuments = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const documents = await this.documentService.getLeadDocuments(
      context,
      req.params.id as string
    );

    res.set("Cache-Control", "private, no-store");
    const documentsWithProtectedUrls = documents.map((document) => ({
      ...document,
      fileUrl: createDocumentDownloadUrl(context, document.id),
    }));

    return ApiResponse.success(res, documentsWithProtectedUrls);
  });

  downloadDocument = asyncHandler(async (req: Request, res: Response) => {
    const documentId = req.params.documentId as string;
    const claims = verifyDocumentDownloadToken(
      typeof req.query.token === "string" ? req.query.token : "",
      documentId
    );
    const document = await this.documentService.getDocumentFileForDownload(
      claims,
      documentId
    );

    res.set({
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    });

    return res.download(document.filePath, document.fileName, (error) => {
      if (error && !res.headersSent) {
        res.status(404).json({
          success: false,
          message: "Document not found",
        });
      }
    });
  });

  deleteDocument = asyncHandler(async (req: Request, res: Response) => {
    const context = this.getAccessContext(req);

    const result = await this.documentService.deleteDocument(
      context,
      req.params.documentId as string
    );

    return ApiResponse.success(res, result);
  });
}

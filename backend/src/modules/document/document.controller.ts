import { Request, Response } from "express";
import { asyncHandler } from "../../utils/async-handler";
import { DocumentService } from "./document.service";

export class DocumentController {
  private documentService =
    new DocumentService();

  uploadDocument = asyncHandler(
    async (req: Request, res: Response) => {
      const document =
        await this.documentService.uploadDocument(
          req.user.organizationId,
          req.params.id as string,
          req.file!
        );

      return res.status(201).json({
        success: true,
        data: document,
      });
    }
  );

  getLeadDocuments = asyncHandler(
    async (req: Request, res: Response) => {
      const documents =
        await this.documentService.getLeadDocuments(
          req.user.organizationId,
          req.params.id as string
        );

      return res.status(200).json({
        success: true,
        data: documents,
      });
    }
  );

  deleteDocument = asyncHandler(
    async (req: Request, res: Response) => {
      const result =
        await this.documentService.deleteDocument(
          req.user.organizationId,
          req.params.documentId as string
        );

      return res.status(200).json({
        success: true,
        data: result,
      });
    }
  );
}
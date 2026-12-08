import fs from "node:fs/promises";
import path from "node:path";
import { DOCUMENT_UPLOAD_DIR } from "../../middlewares/upload.middleware";
import { AutomationExecutor } from "../automation/automation.executor";
import { AutomationEvent } from "../automation/automation.events";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import { buildPaginationMeta, getPagination } from "../../utils/pagination";
import {
  buildLeadAccessWhere,
  findAccessibleLeadOrThrow,
  LeadAccessContext,
} from "../lead/lead.helper";

export class DocumentService {
  private automationExecutor = new AutomationExecutor();
  async getDocuments(
    context: LeadAccessContext,
    query: { search?: string; page?: string; limit?: string } = {}
  ) {
    const { page, limit, skip } = getPagination({
      page: query.page,
      limit: query.limit ?? "20",
    });

    const trimmedSearch = query.search?.trim();

    const where = {
      organizationId: context.organizationId,
      lead: {
        is: buildLeadAccessWhere(context),
      },
      ...(trimmedSearch
        ? {
            OR: [
              {
                fileName: {
                  contains: trimmedSearch,
                  mode: "insensitive" as const,
                },
              },
              {
                lead: {
                  is: {
                    name: {
                      contains: trimmedSearch,
                      mode: "insensitive" as const,
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [total, documents] = await Promise.all([
      prisma.leadDocument.count({ where }),
      prisma.leadDocument.findMany({
        where,
        skip,
        take: limit,
        include: {
          lead: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      }),
    ]);

    return {
      documents,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  async uploadDocument(
    context: LeadAccessContext,
    leadId: string,
    file: Express.Multer.File
  ) {
    const lead = await findAccessibleLeadOrThrow(context, leadId);

    const document = await prisma.leadDocument.create({
      data: {
        organizationId: context.organizationId,
        leadId: lead.id,
        fileName: file.originalname,
        fileUrl: `/uploads/documents/${file.filename}`,
        fileType: file.mimetype,
        fileSize: file.size,
      },
    });

    try {
      await this.automationExecutor.execute({
        event: AutomationEvent.DOCUMENT_UPLOADED,
        organizationId: context.organizationId,
        leadId: lead.id,
        triggeredByUserId: context.userId,
        dedupeKey: `document-uploaded:${document.id}`,
      });
    } catch (error) {
      console.error("DOCUMENT_UPLOADED automation failed", {
        organizationId: context.organizationId,
        leadId: lead.id,
        error,
      });
    }

    return document;
  }

  async getLeadDocuments(
    context: LeadAccessContext,
    leadId: string
  ) {
    await findAccessibleLeadOrThrow(context, leadId);

    return prisma.leadDocument.findMany({
      where: {
        organizationId: context.organizationId,
        leadId,
        lead: {
          is: buildLeadAccessWhere(context, leadId),
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  private resolveStoredFilePath(fileUrl: string): string {
    const storagePrefix = "/uploads/documents/";
    if (!fileUrl.startsWith(storagePrefix)) {
      throw new AppError("Document not found", 404);
    }

    const storedName = fileUrl.slice(storagePrefix.length);
    if (!storedName || path.posix.basename(storedName) !== storedName) {
      throw new AppError("Document not found", 404);
    }

    const storageDirectory = path.resolve(process.cwd(), DOCUMENT_UPLOAD_DIR);
    const filePath = path.resolve(storageDirectory, storedName);
    if (path.dirname(filePath) !== storageDirectory) {
      throw new AppError("Document not found", 404);
    }

    return filePath;
  }

  async deleteDocument(
    context: LeadAccessContext,
    documentId: string
  ) {
    const document = await prisma.leadDocument.findFirst({
      where: {
        id: documentId,
        organizationId: context.organizationId,
        lead: {
          is: buildLeadAccessWhere(context),
        },
      },
      select: {
        id: true,
        fileUrl: true,
      },
    });

    if (!document) {
      throw new AppError("Document not found", 404);
    }

    await prisma.leadDocument.delete({
      where: {
        id: document.id,
      },
    });

    try {
      const filePath = this.resolveStoredFilePath(document.fileUrl);
      await fs.unlink(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
        console.error("Failed to remove deleted document file", {
          documentId: document.id,
          error,
        });
      }
    }

    return {
      message: "Document deleted successfully",
    };
  }

  async getDocumentFileForDownload(
    context: LeadAccessContext,
    documentId: string
  ) {
    const [organization, user] = await Promise.all([
      prisma.organization.findFirst({
        where: {
          id: context.organizationId,
          isActive: true,
        },
        select: {
          id: true,
        },
      }),
      prisma.user.findFirst({
        where: {
          id: context.userId,
          organizationId: context.organizationId,
          role: context.role,
          isActive: true,
        },
        select: {
          id: true,
        },
      }),
    ]);

    if (!organization || !user) {
      throw new AppError("Document not found", 404);
    }

    const document = await prisma.leadDocument.findFirst({
      where: {
        id: documentId,
        organizationId: context.organizationId,
        lead: {
          is: buildLeadAccessWhere(context),
        },
      },
      select: {
        fileName: true,
        fileUrl: true,
      },
    });

    if (!document) {
      throw new AppError("Document not found", 404);
    }

    const filePath = this.resolveStoredFilePath(document.fileUrl);

    return {
      filePath,
      fileName: document.fileName,
    };
  }
}

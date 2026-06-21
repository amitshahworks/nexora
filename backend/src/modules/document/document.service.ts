import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";

export class DocumentService {
  async uploadDocument(
    organizationId: string,
    leadId: string,
    file: Express.Multer.File
  ) {
    const lead =
      await prisma.lead.findFirst({
        where: {
          id: leadId,
          organizationId,
        },
      });

    if (!lead) {
      throw new AppError(
        "Lead not found",
        404
      );
    }
    console.log(file);
    console.log("PATH", file.path);
    return prisma.leadDocument.create({
      data: {
        organizationId,
        leadId,
        fileName: file.originalname,
        fileUrl: `/uploads/documents/${file.filename}`,
        fileType: file.mimetype,
        fileSize: file.size,
      },
    });
  }

  async getLeadDocuments(
    organizationId: string,
    leadId: string
  ) {
    return prisma.leadDocument.findMany({
      where: {
        organizationId,
        leadId,
      },

      orderBy: {
        createdAt: "desc",
      },
    });
  }

  async deleteDocument(
    organizationId: string,
    documentId: string
  ) {
    const document =
      await prisma.leadDocument.findFirst({
        where: {
          id: documentId,
          organizationId,
        },
      });

    if (!document) {
      throw new AppError(
        "Document not found",
        404
      );
    }

    await prisma.leadDocument.delete({
      where: {
        id: documentId,
      },
    });

    return {
      message:
        "Document deleted successfully",
    };
  }
}
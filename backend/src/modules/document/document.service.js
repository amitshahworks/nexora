"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentService = void 0;
const prisma_1 = require("../../config/prisma");
const app_error_1 = require("../../utils/app-error");
class DocumentService {
    async uploadDocument(organizationId, leadId, file) {
        const lead = await prisma_1.prisma.lead.findFirst({
            where: {
                id: leadId,
                organizationId,
            },
        });
        if (!lead) {
            throw new app_error_1.AppError("Lead not found", 404);
        }
        console.log(file);
        console.log("PATH", file.path);
        return prisma_1.prisma.leadDocument.create({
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
    async getLeadDocuments(organizationId, leadId) {
        return prisma_1.prisma.leadDocument.findMany({
            where: {
                organizationId,
                leadId,
            },
            orderBy: {
                createdAt: "desc",
            },
        });
    }
    async deleteDocument(organizationId, documentId) {
        const document = await prisma_1.prisma.leadDocument.findFirst({
            where: {
                id: documentId,
                organizationId,
            },
        });
        if (!document) {
            throw new app_error_1.AppError("Document not found", 404);
        }
        await prisma_1.prisma.leadDocument.delete({
            where: {
                id: documentId,
            },
        });
        return {
            message: "Document deleted successfully",
        };
    }
}
exports.DocumentService = DocumentService;
//# sourceMappingURL=document.service.js.map
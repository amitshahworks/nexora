export interface LeadDocument {
  id: string;
  organizationId: string;
  leadId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
}

export interface UploadDocumentInput {
  leadId: string;
  file: File;
}

export interface DeleteDocumentInput {
  documentId: string;
}
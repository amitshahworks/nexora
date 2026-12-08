export interface LeadDocument {
  id: string;
  organizationId: string;
  leadId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
  lead?: {
    id: string;
    name: string;
  };
}

export interface DocumentsListResponse {
  documents: LeadDocument[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface UploadDocumentInput {
  leadId: string;
  file: File;
}

export interface DeleteDocumentInput {
  documentId: string;
}
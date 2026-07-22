import { api } from "@/services/api";

import type {
  LeadDocument,
  UploadDocumentInput,
} from "../types/document.types";

export const uploadDocument =
  async ({
    leadId,
    file,
  }: UploadDocumentInput): Promise<LeadDocument> => {
    const formData =
      new FormData();

    formData.append(
      "file",
      file
    );

    const response = await api.post(
      `/leads/${leadId}/documents`,
      formData
    );

    return response.data.data;
  };
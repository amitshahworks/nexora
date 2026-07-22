import { api } from "@/services/api";

import type {
  DeleteDocumentInput,
} from "../types/document.types";

export const deleteDocument =
  async ({
    documentId,
  }: DeleteDocumentInput) => {
    const response = await api.delete(
      `/documents/${documentId}`
    );

    return response.data.data;
  };
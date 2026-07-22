import { api } from "@/services/api";

import type {
  LeadDocument,
} from "../types/document.types";

export const getLeadDocuments =
  async (
    leadId: string
  ): Promise<LeadDocument[]> => {
    const response = await api.get(
      `/leads/${leadId}/documents`
    );

    return response.data.data;
  };
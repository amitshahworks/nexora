import { api } from "@/services/api";

import type {
  CreateLeadInput,
  LeadDetails,
  LeadsResponse,
  LeadStage,
  LeadStatus,
  UpdateLeadInput,
} from "../types/lead.types";

export interface GetLeadsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: LeadStatus | "";
  stage?: LeadStage | "";
}

export const getLeads = async (
  params?: GetLeadsParams
): Promise<LeadsResponse> => {
  const response = await api.get(
    "/leads",
    {
      params,
    }
  );

  return response.data.data;
};

export const getLead = async (
  id: string
): Promise<LeadDetails> => {
  const response = await api.get(
    `/leads/${id}`
  );

  return response.data.data;
};

export const createLead = (
  data: CreateLeadInput
) =>
  api.post(
    "/leads",
    data
  );

export const updateLead = (
  id: string,
  data: UpdateLeadInput
) =>
  api.patch(
    `/leads/${id}`,
    data
  );

export const deleteLead = (
  id: string
) =>
  api.delete(
    `/leads/${id}`
  );
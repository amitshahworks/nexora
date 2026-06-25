import { api } from "@/services/api";

interface GetLeadsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  stage?: string;
}

export const getLeads = (
  params?: GetLeadsParams
) =>
  api.get("/leads", {
    params,
  });

export const getLead = (
  id: string
) =>
  api.get(`/leads/${id}`);

export const createLead = (
  data: unknown
) =>
  api.post("/leads", data);

export const updateLead = (
  id: string,
  data: unknown
) =>
  api.put(`/leads/${id}`, data);

export const deleteLead = (
  id: string
) =>
  api.delete(`/leads/${id}`);
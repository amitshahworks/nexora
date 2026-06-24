import { api } from "@/services/api";

export const getLeads = () =>
  api.get("/leads");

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